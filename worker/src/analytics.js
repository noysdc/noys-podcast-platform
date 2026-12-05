const BOT = /(bot|crawler|spider|preview|validator|facebookexternalhit|slackbot|discordbot|whatsapp|telegrambot)/i;
export function classifyAgent(ua = "") {
  const s = ua.toLowerCase();
  if (BOT.test(s)) return { app: "bot", platform: "bot", bot: true };
  const rules = [
    [/overcast/,"overcast","ios"],[/pocket casts|pocketcasts/,"pocket-casts","multi"],
    [/castbox/,"castbox","multi"],[/podcast addict/,"podcast-addict","android"],
    [/apple podcasts|itunes/,"apple-podcasts","ios"],[/spotify/,"spotify","multi"],
    [/google podcasts/,"google-podcasts","android"],[/antennapod/,"antennapod","android"],
    [/xiaoyuzhou/,"xiaoyuzhou","multi"]
  ];
  for (const [re,app,platform] of rules) if (re.test(s)) return {app,platform,bot:false};
  return {app:"unknown",platform:"unknown",bot:false};
}
function reportingDate(timeZone = "UTC") {
  let parts;
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
  } catch {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
  }
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
function dimensions(request, classification, timeZone) {
  return {day:reportingDate(timeZone),country:(request.cf?.country||"ZZ").slice(0,2).toUpperCase(),app:classification.app,platform:classification.platform};
}
export async function recordFeedRequest(env,request,podcastId,response,classification) {
  if (!env.DB) return;
  const d=dimensions(request,classification,env.ANALYTICS_TIME_ZONE||"UTC");
  await env.DB.prepare(`INSERT INTO daily_feed_stats
    (stat_date,podcast_id,app_key,platform_key,country_code,request_count,conditional_request_count,error_count)
    VALUES (?,?,?,?,?,1,?,?) ON CONFLICT(stat_date,podcast_id,app_key,platform_key,country_code) DO UPDATE SET
    request_count=request_count+1,conditional_request_count=conditional_request_count+excluded.conditional_request_count,
    error_count=error_count+excluded.error_count,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .bind(d.day,podcastId,d.app,d.platform,d.country,request.headers.has("if-none-match")||request.headers.has("if-modified-since")?1:0,response.status>=400?1:0).run();
}
export async function recordAudioRequest(env,request,podcastId,episodeId,response,classification) {
  if (!env.DB) return;
  const d=dimensions(request,classification,env.ANALYTICS_TIME_ZONE||"UTC"),status=response?.status||0;
  const bytes=request.method==="HEAD"?0:Number(response?.headers?.get("content-length")||0);
  const isRange=request.headers.has("range"),bot=classification.bot;
  await env.DB.prepare(`INSERT INTO daily_episode_stats
    (stat_date,podcast_id,episode_id,app_key,platform_key,country_code,request_count,valid_request_count,
     range_request_count,head_request_count,response_200_count,response_206_count,response_304_count,error_count,bot_filtered_count,bytes_reported)
    VALUES (?,?,?,?,?,?,1,?,?,?,?,?,?,?,?,?) ON CONFLICT(stat_date,podcast_id,episode_id,app_key,platform_key,country_code) DO UPDATE SET
    request_count=request_count+1,valid_request_count=valid_request_count+excluded.valid_request_count,
    range_request_count=range_request_count+excluded.range_request_count,head_request_count=head_request_count+excluded.head_request_count,
    response_200_count=response_200_count+excluded.response_200_count,response_206_count=response_206_count+excluded.response_206_count,
    response_304_count=response_304_count+excluded.response_304_count,error_count=error_count+excluded.error_count,
    bot_filtered_count=bot_filtered_count+excluded.bot_filtered_count,bytes_reported=bytes_reported+excluded.bytes_reported,
    updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .bind(d.day,podcastId,episodeId,d.app,d.platform,d.country,(request.method==="GET"&&!bot&&(status===200||status===206))?1:0,isRange?1:0,
      request.method==="HEAD"?1:0,status===200?1:0,status===206?1:0,status===304?1:0,status>=400||status===0?1:0,bot?1:0,bytes).run();
}
