// Browser is the default from 2.3. The old settings record stored "server"
// even when someone only changed the tag formatting or the threshold.
export function channelFor(saved={}){
  if(saved?.channel==='index')return 'index';
  if(saved?.channel==='server'&&saved?.channelVersion===1)return 'server';
  return 'browser';
}

// Keep the chips independent of their selection status. Hiding a low-score
// candidate is a display choice, never a way of changing the copied text.
export function choices(items, overrides, detail, manualOnly=false){
  for(const t of items){
    const recommended=!!t.keep||t.source!=='image'||(!t.review&&t.prob*100>=detail);
    t.recommended=recommended;
    t.chosen=overrides.get(t.name)??(recommended&&(!manualOnly||['manual','text'].includes(t.source)));
    t.listed=recommended||overrides.has(t.name)||!!(t.review&&t.prob*100>=detail);
  }
  return items.filter(t=>t.chosen);
}
export function visibleTags(rows,more){
  return rows.filter(t=>t.listed||more.has(t.step));
}
export function chooseBatch(tags,overrides,selected){
  for(const t of tags)overrides.set(t.name,selected);
}
