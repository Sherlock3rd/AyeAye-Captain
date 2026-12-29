const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fromRoot=(...parts)=>fs.readFileSync(path.join(__dirname,'..',...parts),'utf8');
const ctx={};ctx.window=ctx;
const load=key=>vm.runInNewContext(fromRoot('src','deck-'+key+'.js'),ctx,{filename:key});
load('roster');load('lines-a');load('lines-b');
const source=structuredClone(ctx.window.DeckLines);
load('sea-talk');load('signals');load('routine');load('routine-lines');load('dialogue');load('fairway');load('world');load('landfalls');load('talk');
const {DeckLines:crew,DeckVoiceLabels:extra,DeckTalk:talk}=ctx.window;
const {labels}=talk;
const normalize=t=>t.replace(/[\p{P}\s]/gu,'');

test('The offline book checks the revised watch, 16 × 1,000 distinct lines plus battle calls',()=>{
  assert.deepEqual(Array.from(crew,c=>c.name),[...source.map(c=>c.name),'船长','吉布斯',...Array.from(ctx.DeckRoster.reserve(),c=>c.name)]);
  assert.equal(Object.keys(labels).length,41);
  assert.equal(Object.keys(extra).length,27);
  const unique=new Set();
  for(const [id,person] of crew.entries()){
    assert.ok(person.persona&&person.trait);
    assert.deepEqual(Object.keys(person.lines).sort(),Object.keys(labels).sort());
    const before=unique.size;
    for(const [category,group] of Object.entries(person.lines)){
      const original=source[id]?.lines[category];
      if(original)assert.ok(original.every(text=>!group.includes(text)),category);
      const short=['patrol','chat','manual','wind','trim'].includes(category);
      assert.equal(group.length,short?20:25);
      for(const line of group){
        assert.ok(line.length<=24&&!/[\s{}；：;:/]|undefined/.test(line),line);
        assert.ok(/[。！？，…]$/.test(line),line);
        assert.ok(!unique.has(normalize(line)),line);
        unique.add(normalize(line));
      }
    }
    assert.equal(unique.size-before,1000,person.name);
  }
  assert.equal(unique.size,16000);
  const book=fromRoot('docs','crew.md').split(/\r?\n/).filter(l=>l.startsWith('- '));
  const topics=Object.keys({...labels,...ctx.DeckSignals.labels});
  const expected=Array.from(crew,(c,i)=>topics.flatMap(key=>
    Array.from(c.stageLines?.[key]||c.lines[key]||ctx.DeckSignals.pools[i][key]||[],line=>'- '+line))).flat();
  assert.equal(expected.length,16000);
  for(const [id,c]of crew.entries()){
    const live=Object.values(talk.catalogue(c,id)).flat();
    assert.equal(live.length,1000,c.name);
    assert.equal(new Set(live.map(normalize)).size,1000,c.name);
  }
  for(let id=0;id<16;id++)assert.equal(ctx.DeckSignals.pools[id].fishing.length,5);
  for(const kind of ['light','eat','rest','sick','meeting','deck','pet','clothes','angling','flag','treat','reply','fishing','patient']){
    for(const phase of ctx.DeckSignals.pools[0][kind].keys())assert.equal(new Set(ctx.DeckSignals.pools.map(p=>p[kind][phase])).size,16,kind);
  }
  assert.equal(book.length,expected.length);
  assert.deepEqual(book,expected);
});

test('Every captain order names its actual action and the opposite battery is never called to attack',()=>{
  const actions={
    sail0:/收.*帆|帆收到底|落帆|放下全部船帆/,sail50:/半/,sail100:/满帆|升满|全.*帆|帆.*全|升到顶/,
    ready:/战/,standDown:/取消|解除|撤|停止|结束/,anchor:/抛锚|下锚|落锚|放.*锚|锚放下/,
    weigh:/起.*锚|收.*锚|绞锚|锚绞|锚起/,solid:/实心弹/,fireball:/燃烧弹/,chain:/链弹/,
    cover:/隐蔽|躲好|躲藏|掩护/,port:/左/,starboard:/右/,both:/两|双|左右/,volley:/齐|同时开炮/,
    helm:/舵|吉布斯/,takeover:/舵/
  };
  for(const [kind,pattern] of Object.entries(actions)){
    for(const text of crew[6].lines[kind]){
      assert.match(text,pattern,kind+' '+text);
      if(kind==='port'||kind==='starboard'){
        const first=text.split(/[，。！]/).find(v=>/[左右]/.test(v));
        assert.match(first,kind==='port'?/左/:/右/);
      }
    }
  }
});

test('The running speech selector can exhaust every new group without repeats',()=>{
  const player=talk.create(crew);
  for(const [id,c] of crew.entries())for(const [kind,lines] of Object.entries({...c.lines,...c.stageLines})){
    const emitted=new Set();
    for(let i=0;i<lines.length;i++){
      player.speak(id,kind);
      const e=player.log[0];
      assert.equal(e.id,id);
      assert.equal(e.kind,kind);
      emitted.add(e.text);
    }
    assert.deepEqual(emitted,new Set(lines));
  }
});

test('Real weather, damage and flooding trigger specific warnings without repeating every frame',()=>{
  const player=talk.create(crew),actors=Array.from(crew,(c,id)=>({id,deck:0,x:140+id*32}));
  const tasks=actors.map((a,i)=>({kind:i===6||i===7?'bridge':'battle',working:false}));
  const modules=[{grade:0,patched:false}],sea={sea:0},damage={danger:0,fires:0,breaches:0},flood={total:0};
  const tick=(dt=.1)=>player.update(dt,actors,tasks,modules,sea,{revision:0},damage,flood);
  const count=kind=>player.log.filter(e=>e.kind===kind).length;
  tick();
  player.speak(6,'ready');
  for(const [i,kind] of ['swell','storm','cross','squall','giant','calm'].entries()){
    sea.sea=(i+1)%6;tick();
    assert.equal(count(kind),1);assert.equal(player.active.kind,'ready');
  }
  modules[0].grade=2;damage.breaches=1;tick();
  assert.equal(count('hit'),1);
  damage.fires=1;damage.danger=1;tick();
  assert.equal(count('danger'),1);
  flood.total=.46;tick(0);assert.equal(count('critical'),0);
  for(let i=0;i<35;i++)tick();
  assert.equal(count('danger'),1);assert.equal(count('critical'),1);
  assert.equal(player.active.kind,'critical');
  const ids=()=>new Set(player.log.filter(e=>e.kind!=='ready').map(e=>e.id));
  assert.equal(ids().size,9);
  for(let i=0;i<7;i++){sea.sea=(sea.sea+1)%6;tick()}
  assert.equal(ids().size,crew.length);
  tasks[0].injured=true;
  sea.sea=(sea.sea+1)%6;tick();
  assert.equal(player.log[0].id,1);
  const before=player.log.length;
  tasks.forEach(t=>t.injured=true);
  sea.sea=(sea.sea+1)%6;tick();
  assert.equal(player.log.length,before);
});
