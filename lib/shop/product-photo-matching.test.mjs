import assert from "node:assert/strict";
import test from "node:test";
import { editorPhotoMaxBytes } from "../editor/image-formats.js";
import { matchProductPhotos } from "./product-photo-matching.js";

const file=(name,type="image/jpeg",size=100)=>({name,type,size});
const product=(slug,photos=[])=>({slug,photos});

test("matches case-insensitively and orders numbered photos by suffix",()=>{
  const files=[file("red-roses-25-5.avif","image/avif"),file("Red-Roses-25-2.jpg"),file("red-roses-25.JPG")];
  const {matched,unmatched}=matchProductPhotos(files,[product("red-roses-25")]);
  assert.deepEqual(matched[0].files,[files[2],files[1],files[0]]);
  assert.deepEqual(unmatched,[]);
});

test("an exact product slug takes priority over interpreting the suffix",()=>{
  const files=[file("rose-2.jpg"),file("rose-2-3.jpg")];
  const {matched}=matchProductPhotos(files,[product("rose"),product("rose-2")]);
  assert.equal(matched.length,1);
  assert.equal(matched[0].index,1);
  assert.deepEqual(matched[0].files,files);
});

test("reports duplicates and limited capacity while preserving existing photos",()=>{
  const files=[file("rose-5.jpg"),file("rose-2.jpg"),file("rose.jpg"),file("rose-2.webp","image/webp"),file("lily.jpg")];
  const products=[product("rose",[1,2,3]),product("lily",[1,2,3,4,5])];
  const {matched,unmatched}=matchProductPhotos(files,products);
  assert.deepEqual(matched[0].files,[files[2],files[1]]);
  assert.deepEqual(unmatched,[{file:files[3],reason:"duplicate"},{file:files[0],reason:"limit"},{file:files[4],reason:"limit"}]);
  assert.equal(products[0].photos.length,3);
});

test("reports unsupported, oversized, empty, unmatched and ambiguous files",()=>{
  const files=[file("rose.gif","image/gif"),file("rose.jpg","image/jpeg",editorPhotoMaxBytes+1),
    file("rose.jpg","image/jpeg",0),file("rose-6.jpg"),file("lily.png","image/png"),file("rose.jpg")];
  const {matched,unmatched}=matchProductPhotos(files,[product("rose"),product("rose"),product("iris")]);
  assert.deepEqual(matched,[]);
  assert.deepEqual(unmatched.map(({reason})=>reason),["format","size","size","missing","missing","ambiguous"]);
});
