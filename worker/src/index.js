import { getPodcastConfig, validatePodcastSlug } from "./github.js";
import { loadEpisodes, syncPodcastRegistry, ensurePodcastEpisodeRegistered } from "./episodes.js";
import { buildRss } from "./rss.js";
import { classifyAgent, recordAudioRequest, recordFeedRequest } from "./analytics.js";
import { serveAudio } from "./audio.js";
import { handleExternalPodcastAdmin } from "./external.js";
import { handleTelegramWebhook } from "./telegram.js";
import { resolveRedirect } from "./redirects.js";
import { runScheduledChecks } from "./monitoring.js";
import { isPublicOriginConfigured } from "./config.js";
const json=(data,status=200)=>new Response(JSON.stringify(data,null,2),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const origin=env=>(env.PUBLIC_ORIGIN||"").replace(/\/$/,"");
const primary=env=>env.PRIMARY_PODCAST_SLUG||"sample";
async function podcastContext(env,slug) {
  validatePodcastSlug(slug);
  const cache=globalThis.caches?.default;
  const cacheKey=new Request(`https://podcast-platform-internal-cache.local/podcast-context-v2/${slug}`);
  if(cache){const cached=await cache.match(cacheKey);if(cached)return cached.json();}
  const show=await getPodcastConfig(env,slug);
  if (["archived","paused"].includes(show.status)) throw new Error(`Podcast is ${show.status}.`);
  if (show.status && !["active","paused","archived"].includes(show.status)) throw new Error("Invalid podcast status.");
  const episodes=await loadEpisodes(env,show);
  const value={show,episodes};
  if(cache) await cache.put(cacheKey,new Response(JSON.stringify(value),{headers:{"content-type":"application/json","cache-control":"public, max-age=300"}}));
  return value;
}
export function routeFor(pathname,env) {
  if(pathname==="/feed.xml") return {slug:primary(env),type:"feed"};
  if(pathname==="/") return {type:"root"};
  const match=pathname.match(/^\/([a-z0-9][a-z0-9-]{0,79})\/(feed\.xml|audio\/([a-z0-9][a-z0-9-]{0,99})|e\/([a-z0-9][a-z0-9-]{0,99})|chapters\/([a-z0-9][a-z0-9-]{0,99}\.json))$/);
  if(!match) {
    const legacyAudio=pathname.match(/^\/audio\/([a-z0-9][a-z0-9-]{0,99})$/);
    const legacyEpisode=pathname.match(/^\/e\/([a-z0-9][a-z0-9-]{0,99})$/);
    if(legacyAudio)return {slug:primary(env),type:"audio",episodeId:legacyAudio[1]};
    if(legacyEpisode)return {slug:primary(env),type:"episode",episodeId:legacyEpisode[1]};
    return null;
  }
  if(match[2]==="feed.xml") return {slug:match[1],type:"feed"};
  if(match[3]) return {slug:match[1],type:"audio",episodeId:match[3]};
  if(match[4]) return {slug:match[1],type:"episode",episodeId:match[4]};
  if(match[5]) return {slug:match[1],type:"chapters",episodeId:match[5].slice(0,-5)};
  return null;
}
function defer(ctx,label,task){if(ctx?.waitUntil)ctx.waitUntil(Promise.resolve().then(task).catch(error=>console.error(label+" failed",error)));}
export default { async fetch(request,env,ctx) {
  const url=new URL(request.url);
  try {
    if(url.pathname==="/admin/external-podcasts") return await handleExternalPodcastAdmin(request,env);
    if(url.pathname==="/telegram/webhook") return await handleTelegramWebhook(request,env);
    if(request.method==="GET"&&url.pathname==="/health") {
      let databaseConnected = false;
      if (env.DB) {
        try {
          await env.DB.prepare("SELECT 1 AS ok").first();
          databaseConnected = true;
        } catch (error) {
          console.error("D1 health check failed", error);
        }
      }
      const githubConfigured = Boolean(env.GITHUB_OWNER && env.GITHUB_REPO);
      const publicOriginConfigured = isPublicOriginConfigured(env.PUBLIC_ORIGIN);
      const ready = databaseConnected && githubConfigured && publicOriginConfigured;
      return json({
        service:"podcast-platform", architecture:"multi-podcast",
        status:ready?"ok":"configuration_required", time:new Date().toISOString(),
        databaseBinding:Boolean(env.DB), databaseConnected,
        githubConfigured, publicOriginConfigured
      },ready?200:503);
    }
    const redirect = await resolveRedirect(request,env);
    if (redirect) return redirect;
    const route=routeFor(url.pathname,env);
    if(route?.type==="root") return json({name:"Podcast Platform",architecture:"multi-podcast",primaryPodcast:primary(env),routes:["/{podcast-slug}/feed.xml","/{podcast-slug}/audio/{episode-id}","/{podcast-slug}/e/{episode-id}","/{podcast-slug}/chapters/{episode-id}.json","/feed.xml (primary alias)","/health"]});
    if(!route)return new Response("Not Found",{status:404});
    const {show,episodes}=await podcastContext(env,route.slug);
    if(route.type==="feed"&&["GET","HEAD"].includes(request.method)) {
      defer(ctx,"Podcast registry sync",()=>syncPodcastRegistry(env.DB,show,episodes));
      const rss=buildRss(show,episodes,origin(env)||url.origin);
      const latest=Math.max(0,...episodes.map(ep=>Date.parse(ep.published_at)||0));
      const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(rss));
      const etag='W/"'+[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("")+'"';
      const headers={"content-type":"application/rss+xml; charset=utf-8","content-length":String(new TextEncoder().encode(rss).byteLength),"cache-control":"public, max-age=300, stale-while-revalidate=60","access-control-allow-origin":"*","etag":etag,"last-modified":new Date(latest).toUTCString()};
      const inm=request.headers.get("if-none-match");
      const ims=request.headers.get("if-modified-since");
      if(inm===etag||(!inm&&ims&&Date.parse(ims)>=latest)) return new Response(null,{status:304,headers});
      const response=new Response(request.method==="HEAD"?null:rss,{headers});
      try{await recordFeedRequest(env,request,show.podcast_id,response,classifyAgent(request.headers.get("user-agent")||""));}catch(e){console.error("RSS analytics write failed",e);}
      return response;
    }
    if(route.type==="chapters"&&request.method==="GET") {
      const ep=episodes.find(x=>x.episode_id===route.episodeId);
      const items=ep?.chapters?.items;
      if(!ep||!Array.isArray(items)||items.length===0) return new Response("Chapters not found",{status:404});
      const chapters=items.map(ch=>{
        const item={startTime:Number(ch.start_seconds),title:ch.title};
        if(ch.img)item.img=ch.img;
        if(ch.url)item.url=ch.url;
        if(ch.toc!==undefined)item.toc=ch.toc;
        if(ch.end_seconds!==undefined)item.endTime=Number(ch.end_seconds);
        return item;
      });
      const document={version:"1.2.0",author:show.author||show.title,title:ep.title,podcastName:show.title,description:ep.description,chapters};
      return new Response(JSON.stringify(document),{headers:{"content-type":"application/json+chapters; charset=utf-8","cache-control":"public, max-age=300","access-control-allow-origin":"*"}});
    }
    if(route.type==="audio"&&["GET","HEAD"].includes(request.method)) {
      const episode=episodes.find(ep=>ep.episode_id===route.episodeId);
      if(!episode)return new Response("Episode not found",{status:404});
      defer(ctx,"Episode registry sync",()=>ensurePodcastEpisodeRegistered(env.DB,show,episode));
      const classification=classifyAgent(request.headers.get("user-agent")||"");
      let response;
      try{response=await serveAudio(request,env,episode);}catch(error){
        try{await recordAudioRequest(env,request,show.podcast_id,episode.episode_id,new Response(null,{status:502}),classification);}catch(e){console.error("Analytics write failed",e);}
        console.error("Audio storage request failed",error);return new Response("Audio storage error",{status:502});
      }
      try{await recordAudioRequest(env,request,show.podcast_id,episode.episode_id,response,classification);}catch(e){console.error("Audio analytics write failed",e);}
      return response;
    }
    if(route.type==="episode"&&request.method==="GET") {
      const ep=episodes.find(x=>x.episode_id===route.episodeId);
      if(!ep)return new Response("Episode not found",{status:404});
      return Response.redirect(new URL(ep.audio.path, request.url).toString(),302);
    }
    return new Response("Method Not Allowed",{status:405,headers:{Allow:"GET, HEAD"}});
  } catch(error) {
    console.error("Podcast Platform Worker error",error);
    const status=/not found|archived|paused|GitHub API 404/i.test(error.message)?404:500;
    return json({error:status===404?"Not found":"Internal service error"},status);
  }
}, scheduled(controller,env,ctx) {
  ctx.waitUntil(runScheduledChecks(env));
}};
