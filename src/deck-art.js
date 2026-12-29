/* Inline illustrations are self-contained and work offline. */
window.DeckArt=(()=>{
// The same two transparent atlases supply all four meeting states.
const props={
 bell:[0,'召集船钟'],feast:[1,'热鱼汤'],rest:[2,'帆布吊床'],care:[3,'医药包'],
 trade:[4,'货箱与金币'],tools:[5,'木匠工具'],rum:[6,'酒瓶与杯'],water:[7,'淡水桶'],fish:[8,'渔获'],
 lamp:[9,'守夜灯'],raft:[10,'求救木筏'],shot:[11,'炮弹'],cloth:[12,'旧帆与线轴'],
 book:[13,'故事书'],gift:[14,'礼物'],scrub:[15,'清洁用具'],timber:[16,'修材'],bread:[17,'干粮']
};
function card(kind){
 const [i,label]=props[kind]||props.trade;
 const cell=418,x=(i%3)*cell,y=Math.floor(i%9/3)*cell,atlas=i<9?'meeting-atlas':'meeting-events';
 return '<svg class="meeting-icon" role="img" aria-label="'+label+'" viewBox="'+x+' '+y+' '+cell+' '+cell+'" focusable="false"><use href="#'+atlas+'"/></svg>';
}
function mountCards(){
 if(document.getElementById('meeting-atlas'))return;
 const svgNS='http://www.w3.org/2000/svg';
 const root=document.createElementNS(svgNS,'svg'),defs=document.createElementNS(svgNS,'defs'),sheet=document.createElementNS(svgNS,'image');
 root.setAttribute('aria-hidden','true');root.setAttribute('width','0');root.setAttribute('height','0');
 root.style.position='absolute';root.style.pointerEvents='none';
 sheet.id='meeting-atlas';sheet.setAttribute('width','1254');sheet.setAttribute('height','1254');
 sheet.setAttribute('href',DeckMeetingProps);
 const events=sheet.cloneNode();events.id='meeting-events';events.setAttribute('href',DeckEventProps);
 defs.append(sheet,events);root.append(defs);document.body.append(root);
}

function specimen(d,locked=false){return DeckIcons.specimen(d,locked);}
return {card,specimen,mountCards};
})();
