// One capture/write at a time. Keep the durable fingerprint separate from pending work.
export class CheckpointQueue {
  constructor({fingerprint,capture,write,id}) {
    this.fingerprint=fingerprint;this.capture=capture;this.write=write;this.id=id;
    this.last=null;this.tail=Promise.resolve();this.pending=0;
  }
  reset(id){this.id=id;this.last=null;}
  isCurrent(){return this.last===this.fingerprint();}
  save({force=false}={}){
    const id=this.id;
    const task=this.tail.catch(()=>{}).then(async()=>{
      if(id!==this.id)throw Error('Project changed before checkpoint');
      const fingerprint=this.fingerprint();
      if(!force&&this.last===fingerprint)return false;
      const cp=await this.capture();
      if(id!==this.id)throw Error('Project changed during checkpoint');
      await this.write(id,cp);
      if(id!==this.id)return false;
      this.last=fingerprint;
      return true;
    });
    this.pending++;
    this.tail=task.finally(()=>{this.pending--;});
    // Consumers receive the failure, while the next task may retry it.
    return this.tail;
  }
  async protect(action,{attempts=5}={}){
    const id=this.id;
    for(let i=0;i<attempts;i++){
      await this.save();
      if(id!==this.id)throw Error('Project changed while preparing switch');
      if(this.isCurrent())return action(); // synchronous mutation before another UI event
    }
    throw Error('Project kept changing; stop editing and retry');
  }
}
