/** Public files only. Authentication and API locations never come from this index. */
export type ArtIndex = {origin:string; revision:string; files:Record<string,string>};

export function artPath(index:ArtIndex | undefined, file:string) {
  const hash=index?.files[file];
  const versioned=hash ? file.replace(/\.(webp|json)$/, '.'+hash+'.$1') : file;
  return (index?.origin ?? '')+'/game-art/'+versioned;
}
