// Portable extension lifecycle. Host adapters supply capabilities; no arbitrary remote scripts.
export class Registry {
  #active=new Map();
  constructor(host){this.host=host;}
  async enable(plugin){
    if(!plugin.id||plugin.apiVersion!==1||typeof plugin.activate!=='function') throw Error('Invalid plugin manifest');
    if(this.#active.has(plugin.id)) throw Error('Already enabled: '+plugin.id);
    for(const c of plugin.requires||[])if(!this.host.capabilities.includes(c))throw Error('Missing host capability: '+c);
    const cleanup=await plugin.activate(this.host);
    this.#active.set(plugin.id,typeof cleanup==='function'?cleanup:()=>{});
  }
  async disable(id){const cleanup=this.#active.get(id);if(cleanup){await cleanup();this.#active.delete(id);}}
}
