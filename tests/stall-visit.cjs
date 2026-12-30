/* Use the same queue whether it is beside the desk or in a narrow dialog. */
module.exports=async function visit(page,group,buyer,touch=false){
 const hit=el=>touch?el.tap():el.click();
 const compact=await page.locator('#stall-guests').isVisible();
 if(compact)await hit(page.locator('#stall-guests'));
 const selector=(compact?'#stall-book':'#stall-line')+' [data-group="'+group+'"]:has(.'+(buyer?'wants':'brings')+')';
 await hit(page.locator(selector).first());
};
