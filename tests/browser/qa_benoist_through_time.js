// Browser test of the shipped Book: a real plate, its timeline and a bad image.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.argv[2];
if (!base) throw Error("Usage: node tests/browser/qa_benoist_through_time.js <url of book/>");
(async () => {
  const executablePath=process.env.CITY_CHROMIUM;
  const browser=await chromium.launch(executablePath?{executablePath,args:["--no-sandbox","--disable-dev-shm-usage"]}:{});
  try {
    for (const width of [390, 820, 1440]) {
      const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
      const page=await ctx.newPage();
      const errors=[];
      page.on("pageerror", e=>errors.push(e.message));
      await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r=>r.abort());
      await page.goto(base+"#/sheet/rijks-RP-P-1908-258/then");
      await page.locator('[data-time-status] a[href="#/time/naples-palace"]').click();
      await page.waitForFunction(()=>document.querySelector('#tmStage img.on')?.naturalWidth>300);
      assert.equal(await page.locator(".tmtick").count(),3);
      await page.locator("#tmStage").press("ArrowRight");
      await page.waitForFunction(()=>document.querySelector('#tmStage img.on')?.naturalWidth>300);
      assert.match(await page.locator("#tmCap").innerText(), /Зоммер/);
      await page.route("**/book/img/time/naples_palace-modern.jpg", r=>r.fulfill({status:404,body:""}));
      await page.locator(".tmtick").last().click();
      const unavailable=page.getByText("Изображение этой эпохи не загрузилось.",{exact:true});
      await unavailable.waitFor({state:"visible",timeout:4000});
      assert.equal(await page.locator("#tmCap a").first().count(),1);
      await page.locator("#tmStage").press("ArrowLeft");
      await unavailable.waitFor({state:"hidden"});
      await page.waitForFunction(()=>document.querySelector('#tmStage img.on')?.naturalWidth>300);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+4));
      for (const [id,count] of Object.entries({"trinite":3,"amalfi":3,"madeleine-interior":4,"notre-dame":7})) {
        await page.goto(base+"#/time/"+id);
        await page.waitForFunction(n=>document.querySelectorAll(".tmtick").length===n,count);
        for (const tick of await page.locator(".tmtick").all()) {
          await tick.click();
          await page.waitForFunction(()=>document.querySelector('#tmStage img.on')?.naturalWidth>300);
        }
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+4),id);
        assert.equal(await page.locator("#tmCap a").first().count(),1,id);
      }
      assert.deepEqual(errors,[]);
      console.log("PASS time: five stories, keyboard, missing frame, recovery",width);
      await ctx.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
