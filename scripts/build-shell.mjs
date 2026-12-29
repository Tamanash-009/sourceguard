import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";
async function list(dir, root = dir) {
  const out=[]; for (const ent of await readdir(dir,{withFileTypes:true})) {
    const path=join(dir,ent.name); if(ent.isDirectory()) out.push(...await list(path,root)); else out.push("/"+path.slice(root.length+1));
  } return out;
}
const all=(await list("out")).filter(path=>path!=="/sw.js" && !path.startsWith("/404") && !path.startsWith("/_not-found")).sort();
const paths=all.map(path=>path.endsWith("/index.html")?path.slice(0,-10):path==="/index.html"?"/":path);
const hash=createHash("sha256");for(const path of all)hash.update(path).update(await readFile("out"+path));
const script=await readFile("public/sw.js","utf8");
await writeFile("out/sw.js",script.replace('"sourceguard-build"',JSON.stringify("sourceguard-"+hash.digest("hex").slice(0,16))).replace("/* BUILD_SHELL */ []",JSON.stringify([...new Set(paths)])));
