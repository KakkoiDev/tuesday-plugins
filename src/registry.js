// Portable extension lifecycle. Host adapters supply capabilities; no arbitrary remote scripts.
export class Registry {
  #active=new Map();
  #busy=new Set();
  constructor(host){this.host=host;}
  async enable(plugin){
    if(!plugin.id||plugin.apiVersion!==1||typeof plugin.activate!=='function') throw Error('Invalid plugin manifest');
    if(this.#active.has(plugin.id)||this.#busy.has(plugin.id)) throw Error('Already enabled: '+plugin.id);
    for(const c of plugin.requires||[])if(!this.host.capabilities.includes(c))throw Error('Missing host capability: '+c);
    this.#busy.add(plugin.id);
    try {
      const cleanup=await plugin.activate(this.host);
      this.#active.set(plugin.id,typeof cleanup==='function'?cleanup:()=>{});
    } finally {this.#busy.delete(plugin.id);}
  }
  async disable(id){
    if(this.#busy.has(id))throw Error('Plugin transition in progress: '+id);
    const cleanup=this.#active.get(id);if(!cleanup)return;
    this.#busy.add(id);try{await cleanup();this.#active.delete(id);}finally{this.#busy.delete(id);}
  }
}
