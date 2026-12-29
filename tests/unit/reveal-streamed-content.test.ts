import assert from "assert";
import { revealContent } from "../../scripts/reveal-streamed-content.mjs";

const page = (skeleton: string, content: string) =>
  `<main><!--$?--><template id="B:0"></template>${skeleton}<!--/$--></main><footer></footer>` +
  `<div hidden id="S:0">${content}</div><script>$RB=[];$RV=function(a){};$RC=function(a,b){};$RC("B:0","S:0")</script><script>next</script>`;

const content = "<h1>درس</h1><!--$--><div>جزء</div><!--/$-->";
assert.strictEqual(
  revealContent(page("<p>skeleton</p>", content)),
  `<main><!--$-->${content}<!--/$--></main><footer></footer><script>next</script>`,
  "content takes the skeleton's place and the swap script goes away"
);
assert.strictEqual(revealContent("<main>plain page</main>"), null, "a page without the boundary is left alone");
assert.strictEqual(revealContent(page("<!--$--><p></p><!--/$-->", content)), null, "unexpected markup is left alone");
assert.strictEqual(revealContent(page("<p></p>", content).replace("$RV=", "$RX=")), null, "another React runtime is left alone");
console.log("✅ reveal-streamed-content: all checks passed");
