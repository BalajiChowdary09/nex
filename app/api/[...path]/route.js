import {getChatGPTUser} from "../../chatgpt-auth";
import {env} from "cloudflare:workers";
import {handle} from "../../../lib/workspace.mjs";
export const dynamic='force-dynamic';
async function route(request){return handle(request,await getChatGPTUser(),env.DB)}
export {route as GET,route as POST,route as PATCH,route as DELETE};
