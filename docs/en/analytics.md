# Analytics

The platform records HTTP requests. It does not independently verify unique listeners or completed plays.

Available observations include feed requests, audio requests, GET and HEAD methods, Range requests, response status, estimated response bytes, and heuristic app detection from User-Agent strings.

Auto-downloads, prefetching, retries, seeking, and interrupted transfers can all generate requests. Request counts must never be presented as verified plays or unique listeners.

Raw IP addresses and persistent listener fingerprints should not be stored. Listening duration and completion metrics should only be shown when a platform provides those measurements.