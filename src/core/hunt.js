import { DigSession } from './dig-engine.js'
import { registerTreasure } from './state.js'

const corners = [0, 6, 42, 48]
const distance = (a,b) => Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))
const adjacent = (a,b) => Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)) === 1

export class Hunt extends DigSession {
  constructor(realm, stats, emit, rng) {
    super(realm, {...stats, gridCols:7, gridRows:7, droneCount:0, radarLevel:0, chainChance:0}, emit, rng)
    this.energy = 20 + (stats.collectionBonus || 0)
    this.moves = this.traps = 0
    this.tool = 'pick'
    this.note = '点岩块开挖，或先探测右上角'
    this.hunt = true
  }

  _buildPit() {
    for(let i=0;i<49;i++){
      const layers=this.rng()<0.18 ? 2 : 1
      this.cells.push({x:i%7,y:Math.floor(i/7),layers,maxLayers:layers,hp:1,maxHp:1,
        cleared:false,read:i===0||i===48,treasureIdx:-1,hitFlash:0,recoil:0,seed:this.rng()})
    }
    const pool=this.realm.treasures
    const first=this._randInt(0,2)
    const second=this.rng()<0.08 ? 3 : (first+this._randInt(1,2))%3
    for(const treasure of [pool[first],pool[second]]){
      const {w,h}=treasure
      const options=[]
      for(let y=0;y<=7-h;y++) for(let x=0;x<=7-w;x++){
        const cells=Array.from({length:w*h},(_,i)=>(y+Math.floor(i/w))*7+x+i%w)
        if(cells.every(i=>!corners.includes(i)&&this.cells[i].treasureIdx<0)) options.push({x,y,w,h,cells})
      }
      const p=options[this._randInt(0,options.length-1)]
      for(const i of p.cells) this.cells[i].treasureIdx=this.treasurePlacements.length
      this.treasurePlacements.push({...p,treasure,quality:100,unearthed:false})
    }
    // Leave enough stamina for both corner scans and careful extraction, even on dense boards.
    let budget=16
    for(const p of this.treasurePlacements)budget-=p.cells.length
    for(const p of this.treasurePlacements)for(const i of p.cells){
      const c=this.cells[i]
      if(c.layers===2){
        if(budget>=2) budget-=2
        else c.layers=c.maxLayers=1
      }
    }
    const free=this.cells.filter((c,i)=>c.treasureIdx<0&&!corners.includes(i))
    for(let n=0;n<7;n++){
      const c=free.splice(this._randInt(0,free.length-1),1)[0]
      if(n<5)c.trap=true
      else c.special='time'
    }
    for(const c of this.cells)c.danger=this.cells.filter(t=>t.trap&&adjacent(c,t)).length
  }

  get limit(){return 1+this.treasurePlacements.reduce((s,p)=>s+p.cells.length,0)}
  get target(){return this.treasurePlacements.find(p=>!p.unearthed)}
  clue(c){return this.target ? distance(c,this.target) : '✓'}
  act(c){
    if(this.state!=='running'||!c||c.cleared||!this.target)return
    const scan=this.tool==='scan', hammer=this.tool==='hammer'
    if(scan&&c.read){this.note='此处已有读数，换一格探测';return}
    const cost=scan?2:hammer?1:c.maxLayers===2?3:1
    if(cost>this.energy){this.note='体力不足，换工具或撤离';return}
    this.moves++
    this.energy-=cost
    c.read=true
    this.note='探测完成 · 红色 × 表示此格有陷阱'
    if(!scan){
      this.note='新线索已标在坑底'
      if(c.trap){
        this.energy-=4
        this.traps++
        this.note='触发毒气！额外损失 4 体力'
        this.emit('bomb',{gx:c.x+.5,gy:c.y+.5})
      }
      if(c.special==='time'){this.energy+=4;c.special=null;this.note='水晶补给 +4 体力'}
      if(c.treasureIdx>=0){
        const p=this.treasurePlacements[c.treasureIdx]
        if(hammer)p.quality=Math.max(10,p.quality-30)
        this.note=p.treasure.name+' · 完整度 '+p.quality+'%'
      }
      this.damageCell(c,1)
    }
    this.tool='pick'
    if(this.energy<=0)this.exit(true)
  }

  _checkTreasure(i){
    const p=this.treasurePlacements[i]
    if(p.unearthed||!p.cells.every(j=>this.cells[j].cleared))return
    super._checkTreasure(i)
    const item=this.foundTreasures.at(-1)
    item.quality=p.quality
    const value=Math.round(item.bonus*p.quality/100)
    this.runCoins+=value-item.bonus
    item.bonus=value
    this.floaters.at(-1).text=p.treasure.name+' +'+value
    this.energy+=2
    this.note=p.treasure.name+' +2 体力 · '+(this.target?'首件已保险，读数已切换':'两宝到手，请撤离')
  }

  exit(failed=false){
    if(this.state!=='running')return
    this.failed=failed
    if(failed){
      this.runCoins=Math.floor(this.runCoins/2)
      this.foundTreasures.splice(1)
    }
    if(!failed&&this.foundTreasures.length===2&&this.moves<=this.limit&&!this.traps&&this.foundTreasures.every(t=>t.quality===100)){
      this.foundTreasures[1].foil=true
    }
    this.state='finished'
    this.emit('finish')
  }

  tick(dt){
    // Reuse impact and floater decay without running the timed arcade simulation.
    this.animateEffects(dt)
  }
}

export function bankHunt(state,run){
  if(run.state!=='finished'||run.banked)return
  run.banked=true
  for(const item of run.foundTreasures){
    const id=item.treasure.id
    registerTreasure(state,id)
    const record=state.treasures[id]
    record.quality=Math.max(record.quality||0,item.quality)
    if(item.foil)record.foil=true
  }
}
