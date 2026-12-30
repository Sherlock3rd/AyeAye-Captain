// Shipboard damage controls. The selected plate follows the near side of the
// hull. Once an order is issued, each shot keeps its original target.
window.DamageControl=function({damage,flooding,rescue,crew,nearSide,align,flash,restore}){
  const {modules,state:flood}=flooding;
  const $=id=>document.getElementById(id), bands=['上舷','浪线','水下'];
  const parts=['艉部','艉中','船中','艏中','艏部'], scars=['完好','擦伤','重伤','已封堵'];
  const plates=[],orders=[];
  let band=0,section=2,grade=2,incendiary=false,shock=0,count=0;
  function text(node,v){if(node.textContent!==v)node.textContent=v}
  function press(node,value){
    const v=String(value);
    if(node.getAttribute('aria-pressed')!==v)node.setAttribute('aria-pressed',v);
  }
  const name=side=>side>0?'右舷':'左舷';
  function sidePlate(side,band,section){
    return modules.find(m=>m.side===side&&m.band===band&&m.section===section);
  }
  for(const [k,title] of bands.entries()){
    const label=document.createElement('span');
    label.textContent=title;$('plates').append(label);
    for(let j=0;j<5;j++){
      const cell=document.createElement('button');
      cell.dataset.band=k;cell.dataset.section=j;
      cell.onclick=()=>{band=k;section=j;draw()};
      $('plates').append(cell);plates.push({cell,k,j});
    }
  }
  function setGrade(value){
    grade=value;
    document.querySelectorAll('[data-grade]').forEach(b=>{
      const on=+b.dataset.grade===grade;
      press(b,on);b.classList.toggle('active',on);
    });
  }
  setGrade(grade);
  document.querySelectorAll('[data-grade]').forEach(b=>b.onclick=()=>setGrade(+b.dataset.grade));
  $('incendiary').onclick=()=>{incendiary=!incendiary;press($('incendiary'),incendiary)};
  $('auto-rescue').onclick=()=>{
    rescue.setEnabled(!rescue.state.enabled);
    const on=rescue.state.enabled;
    press($('auto-rescue'),on);
    text($('auto-rescue').firstElementChild,on?'开':'关');
    flash(on?'船员恢复自主救援':'自主救援暂停');
  };
  function shoot(salvo){
    if(flood.sinking||orders.length>8)return;
    align();
    const side=nearSide();
    if(salvo){band=2;section=2;setGrade(2)}
    const targets=salvo?[0,1,2,3,4]:[section];
    for(const [i,j] of targets.entries()){
      const m=sidePlate(side,band,j);
      orders.push({m,grade,fire:incendiary,delay:i*.27,launched:false,salvo});
    }
    if(salvo)flash(name(side)+' · 五发水下齐射');
    draw();
  }
  $('strike').onclick=()=>shoot(false);
  $('salvo').onclick=()=>shoot(true);
  function repair(){
    orders.length=0;shock=count=0;
    damage.repair();flooding.reset();rescue.reset();restore();
    draw();
  }
  $('repair').onclick=$('restart').onclick=()=>{
    repair();
    flash('船体已修复 · 舱室已排空');
  };
  function update(dt){
    shock*=Math.exp(-dt*8);
    for(let i=0;i<orders.length;){
      const shot=orders[i],{m,grade:g}=shot;
      shot.delay-=dt;
      if(!shot.launched&&shot.delay<=0){
        damage.aim(m.side,m,g);shot.launched=true;
      }
      if(shot.delay>-.2){i++;continue}
      orders.splice(i,1);
      const heavy=g===2&&(m.grade<2||m.patched);
      damage.hit(m.side,m,g);
      shock=g===2?5.8:1.8;
      if(heavy)count++;
      const patient=heavy&&(shot.salvo?m.section===1:m.band===2||count%2===0)?rescue.impact(m):null;
      const fire=(shot.fire||heavy&&count%3===0&&m.band!==2)&&damage.ignite(m);
      if(!shot.salvo){
        const status=m.grade===1?(g===1?'擦伤':'加固船板挡下重击 · 出现裂纹'):m.depth>0?'击穿进水':'击穿';
        flash(name(m.side)+parts[m.section]+' · '+status+(fire?'起火':'')+
          (patient==null?'':' · '+crew[patient].name+'受伤'));
      }
    }
  }
  let lastSide;
  function draw(){
    const side=nearSide(),target=sidePlate(side,band,section);
    const wet=modules.filter(m=>m.flow>0);
    text($('water'),flood.total>=.0005&&flood.total<.005?'<1%':Math.round(100*flood.total)+'%');
    $('fill').style.width=Math.min(100,flood.total*100)+'%';
    $('fill').style.background=flood.total>.55?'#ff6547':'';
    text($('broadside'),name(side)+' · 选板');
    const rate=flood.rate<.0005?'<0.1':(100*flood.rate).toFixed(1);
    text($('leaks'),flood.sunk?'已沉没':flood.sinking?'正在沉没':wet.length?
      wet.length+' 处进水 · '+rate+'%/秒':'无进水');
    text($('aim-point'),parts[section]+' · '+bands[band]);
    text($('immersion'),target.patched?'已封堵':target.flow>0?'进水中':target.depth>0?'浪面覆盖 '+Math.ceil(target.wet*100)+'%':'高于浪面');
    for(const {cell,k,j} of plates){
      const m=sidePlate(side,k,j),scar=m.patched?3:m.grade;
      const label=name(side)+parts[j]+' · '+bands[k]+' · '+scars[scar]+(m.flow>0?' · 进水':'');
      const fill=Math.round(100*m.wet)+'%';
      if(cell.style.getPropertyValue('--wet')!==fill)cell.style.setProperty('--wet',fill);
      if(cell.dataset.scar!==String(scar))cell.dataset.scar=scar;
      if(cell.title!==label){cell.title=label;cell.setAttribute('aria-label',label)}
      press(cell,m===target);
      text(cell,scar?['','╱',m.flow>0?'↓':'×','+'][scar]:j===0?'艉':j===4?'艏':'');
      // Keep keyboard order fixed across camera rotations
      if(side!==lastSide){
        cell.style.gridColumn=side>0?j+2:6-j;
        cell.style.gridRow=k+1;
      }
    }
    lastSide=side;
  }
  draw();
  return {draw,update,repair,get shock(){return shock}};
};
