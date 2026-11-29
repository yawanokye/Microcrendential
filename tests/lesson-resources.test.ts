import test from "node:test";
import assert from "node:assert/strict";
import { educationalVideoEmbed } from "../src/lib/lesson-resources";

test("educational video embeds accept only canonical public archive items",()=>{
  assert.equal(educationalVideoEmbed({url:"https://archive.org/details/mit-lecture_1"}),"https://archive.org/embed/mit-lecture_1");
  assert.equal(educationalVideoEmbed({url:"https://archive.org.attacker.example/details/video"}),"");
  assert.equal(educationalVideoEmbed({url:"https://archive.org/details/../../admin"}),"");
  assert.equal(educationalVideoEmbed({url:"http://archive.org/details/video"}),"");
  assert.equal(educationalVideoEmbed({url:"https://user:pass@archive.org/details/video"}),"");
});
