import test from 'node:test'
import assert from 'node:assert/strict'
import { Hunt,bankHunt } from '../src/core/hunt.js'
import { computeStats,createInitialState,deserializeState,serializeState } from '../src/core/state.js'
import { REALMS } from '../src/data/realms.js'

function play(seed=1){
  const run=new Hunt(REALMS[seed%4],computeStats(createInitialState()),()=>{},()=>((seed=seed*16807%2147483647)/2147483647))
  run.start()
  return run
}

test('four public corner readings uniquely locate both targets within starting energy',()=>{
  for(let seed=1;seed<=500;seed++){
    const r=play(seed)
    for(const i of [6,42]){r.tool='scan';r.act(r.cells[i])}
    for(let n=0;n<2;n++){
      const {w,h}=r.target
      const matches=r.cells.filter(c=>[0,6,42,48].every(i=>{
        const a=r.cells[i]
        return Math.max(Math.abs(c.x-a.x),Math.abs(c.y-a.y))===r.clue(a)
      }))
      assert.equal(matches.length,1)
      const {x,y}=matches[0]
      for(let j=0;j<h;j++)for(let k=0;k<w;k++)r.act(r.cellAt(x+k,y+j))
    }
    assert.equal(r.foundTreasures.length,2)
    assert.ok(r.energy>0)
    r.exit()
    assert.ok(!r.foundTreasures[1].foil)
  }
})

test('safe perfect pair banks once, persists foil and awards stamina',()=>{
  const r=play(),s=createInitialState()
  for(const p of r.treasurePlacements)for(const i of p.cells)r.act(r.cells[i])
  bankHunt(s,r)
  assert.equal(Object.keys(s.treasures).length,0)
  r.exit();bankHunt(s,r);bankHunt(s,r)
  assert.equal(s.treasures[r.foundTreasures[1].treasure.id].count,1)
  assert.equal(computeStats(deserializeState(serializeState(s))).collectionBonus,1)
})

test('hammer damages treasure, poison forces half payout with first item insured',()=>{
  const r=play()
  r.tool='hammer'
  for(const i of r.target.cells)r.act(r.cells[i])
  assert.equal(r.foundTreasures[0].quality,70)
  const c=r.cells.find(t=>t.trap)
  r.energy=5
  const before=r.runCoins
  r.act(c)
  assert.ok(r.failed)
  assert.equal(r.runCoins,Math.floor((before+Math.round(r.realm.baseCoinPerTile*(c.maxLayers===2?1.45:1)))/2))
  assert.equal(r.foundTreasures.length,1)
})
