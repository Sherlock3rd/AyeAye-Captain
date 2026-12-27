/* Local saves are separate from automatic recovery and preview scenes. */
(function(root){'use strict';
 const MAIN='fogbound-save-v1',BACKUP='fogbound-backup-v1',AUTO='fogbound-auto-v1';
 function repository(store,engine){return{
  save(state){const data=engine.save(state);engine.load(data);const previous=store.getItem(MAIN);if(previous){try{engine.load(previous);store.setItem(BACKUP,previous);}catch{/* Never replace a good backup with a corrupt save. */}}store.setItem(MAIN,data);return data;},
  recover(){const value=store.getItem(AUTO);if(!value)throw Error('没有自动恢复点');return engine.load(value);},
  load(){const value=store.getItem(MAIN);try{if(!value)throw Error('没有手动存档');return {state:engine.load(value),backup:false};}catch(error){const backup=store.getItem(BACKUP);if(!backup)throw error;return {state:engine.load(backup),backup:true};}},
  checkpoint(state){if(!state.started||state.preview||state.outcome)return false;const text=engine.save(state);engine.load(text);store.setItem(AUTO,text);return true;}
 };}
 const api={repository,keys:{MAIN,BACKUP,AUTO}};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.CaptainStorage=api;
})(typeof window!=='undefined'?window:globalThis);
