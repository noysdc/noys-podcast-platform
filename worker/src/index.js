import { getPodcastConfig, getPodcastFeed, validatePodcastSlug } from "./github.js";
import { loadEpisodes, ensurePodcastRegistered, ensurePodcastEpisodeRegistered } from "./episodes.js";
import { classifyAgent, recordAudioRequest, recordFeedRequest } from "./analytics.js";
import { serveAudio } from "./audio.js";
import { handleExternalPodcastAdmin } from "./external.js";
import { handleTelegramWebhook } from "./telegram.js";
import { resolveRedirect } from "./redirects.js";
import { runScheduledChecks, runScheduledAnalyticsReport } from "./monitoring.js";
import { isPublicOriginConfigured } from "./config.js";
const json=(data,status=200)=>new Response(JSON.stringify(data,null,2),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const origin=env=>(env.PUBLIC_ORIGIN||"").replace(/\/$/,"");
const primary=env=>env.PRIMARY_PODCAST_SLUG||"sample";
const isolatePodcastCache = new Map();
const isolateShowCache = new Map();
const isolateFeedCache = new Map();
const CACHE_TTL_MS = 60_000;
async function podcastShow(env,slug) {
  validatePodcastSlug(slug);
  const now = Date.now();
  const cached = isolateShowCache.get(slug);
  if (cached && cached.expiresAt > now) return cached.value;
  const show = await getPodcastConfig(env,slug);
  if (["archived","paused"].includes(show.status)) throw new Error(`Podcast is ${show.status}.`);
  if (show.status && !["active","paused","archived"].includes(show.status)) throw new Error("Invalid podcast status.");
  isolateShowCache.set(slug,{value:show,expiresAt:now+CACHE_TTL_MS});
  return show;
}
async function podcastFeed(env,slug) {
  const now = Date.now();
  const cached = isolateFeedCache.get(slug);
  if (cached && cached.expiresAt > now) return cached.value;
  const value = await getPodcastFeed(env,slug);
  isolateFeedCache.set(slug,{value,expiresAt:now+CACHE_TTL_MS});
  return value;
}
async function podcastContext(env,slug) {
  const now = Date.now();
  const local = isolatePodcastCache.get(slug);
  if (local && local.expiresAt > now) return local.value;
  const cache=globalThis.caches?.default;
  const cacheKey=new Request(`https://podcast-platform-internal-cache.local/podcast-context-v3/${slug}`);
  if(cache){const cached=await cache.match(cacheKey);if(cached){const value=await cached.json();isolatePodcastCache.set(slug,{value,expiresAt:now+CACHE_TTL_MS});return value;}}
  const show=await podcastShow(env,slug);
  const episodes=await loadEpisodes(env,show);
  const value={show,episodes};
  isolatePodcastCache.set(slug,{value,expiresAt:now+CACHE_TTL_MS});
  if(cache) await cache.put(cacheKey,new Response(JSON.stringify(value),{headers:{"content-type":"application/json","cache-control":"public, max-age=60"}}));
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
export default { async fetch(request,env) {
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
      const githubConfigured = Boolean(env.GITHUB_OWNER && env.GITHUB_REPO && env.GITHUB_TOKEN);
      const publicOriginConfigured = isPublicOriginConfigured(env.PUBLIC_ORIGIN);
      const ready = databaseConnected && githubConfigured && publicOriginConfigured;
      return json({
        service:"podcast-platform", architecture:"multi-podcast",
        status:ready?"ok":"configuration_required", time:new Date().toISOString(),
        databaseBinding:Boolean(env.DB), databaseConnected,
        githubConfigured, githubReadTokenConfigured:Boolean(env.GITHUB_TOKEN), publicOriginConfigured
      },ready?200:503);
    }
    const redirect = await resolveRedirect(request,env);
    if (redirect) return redirect;
    const route=routeFor(url.pathname,env);
    if(route?.type==="root") return json({name:"Podcast Platform",architecture:"multi-podcast",primaryPodcast:primary(env),routes:["/{podcast-slug}/feed.xml","/{podcast-slug}/audio/{episode-id}","/{podcast-slug}/e/{episode-id}","/{podcast-slug}/chapters/{episode-id}.json","/feed.xml (primary alias)","/health"]});
    if(!route)return new Response("Not Found",{status:404});
    if(route.type==="feed"&&["GET","HEAD"].includes(request.method)) {
      const show=await podcastShow(env,route.slug);
      const {content:rss,etag:sourceEtag}=await podcastFeed(env,route.slug);
      const digest=sourceEtag || '"' + [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(rss)))].map(byte=>byte.toString(16).padStart(2,"0")).join("") + '"' ;
      const etag=digest.startsWith('"')||digest.startsWith("W/")?digest:'"' + digest + '"' ;
      const bytesLength=new TextEncoder().encode(rss).byteLength;
      const headers={"content-type":"application/rss+xml; charset=utf-8","content-length":String(bytesLength),
        "cache-control":"public, max-age=300","access-control-allow-origin":"*","etag":etag};
      if(request.method==="GET") {
        try{await ensurePodcastRegistered(env.DB,show);}catch(e){console.error("Podcast registration failed",e);}
      }
      const validators=(request.headers.get("if-none-match")||"").split(",").map(value=>value.trim());
      if(request.method==="GET"&&(validators.includes("*")||validators.includes(etag))) {
        const response=new Response(null,{status:304,headers});
        try{await recordFeedRequest(env,request,show.podcast_id,response,classifyAgent(request.headers.get("user-agent")||""));}catch(e){console.error("RSS analytics write failed",e);}
        return response;
      }
      const response=new Response(request.method==="HEAD"?null:rss,{headers});
      if(request.method==="GET") {
        try{await recordFeedRequest(env,request,show.podcast_id,response,classifyAgent(request.headers.get("user-agent")||""));}catch(e){console.error("RSS analytics write failed",e);}
      }
      return response;
    }
    const {show,episodes}=await podcastContext(env,route.slug);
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
      if(request.method==="GET") await ensurePodcastEpisodeRegistered(env.DB,show,episode);
      const classification=classifyAgent(request.headers.get("user-agent")||"");
      let response;
      try{response=await serveAudio(request,env,episode);}catch(error){
        if(request.method==="GET") try{await recordAudioRequest(env,request,show.podcast_id,episode.episode_id,new Response(null,{status:502}),classification);}catch(e){console.error("Analytics write failed",e);}
        console.error("Audio storage request failed",error);return new Response("Audio storage error",{status:502});
      }
      if(request.method==="GET") try{await recordAudioRequest(env,request,show.podcast_id,episode.episode_id,response,classification);}catch(e){console.error("Audio analytics write failed",e);}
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
  if (controller.cron === "0 9 * * *") {
    ctx.waitUntil(runScheduledAnalyticsReport(env, 1));
    return;
  }
  if (controller.cron === "15 9 * * MON") {
    ctx.waitUntil(runScheduledAnalyticsReport(env, 7));
    return;
  }
  ctx.waitUntil(runScheduledChecks(env));
}};
