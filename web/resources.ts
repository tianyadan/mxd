import {artPath,type ArtIndex} from '../shared/resources';

// Injected by the split server. Local dev and standalone packages use relative URLs.
export const artFile=(file:string)=>artPath((globalThis as {__starArt?:ArtIndex}).__starArt,file);
export const imageURL=(name:string)=>artFile(name+'.webp');
