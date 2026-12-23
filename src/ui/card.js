import * as T from 'three'
import { createTreasureMesh } from '../render3d/treasure-meshes.js'
import { RARITIES } from '../data/realms.js'

export function displayCard(game,t,record){
  const dialog=document.querySelector('#portrait')
  const canvas=dialog.querySelector('canvas')
  const ctx=canvas.getContext('2d')
  const rarity=RARITIES[t.rarity]
  const gold=record.foil?'#fff0ae':'#ebc07b'
  const color=record.foil?'#94fff0':rarity.color
  const bg=ctx.createRadialGradient(450,535,0,450,535,715)
  bg.addColorStop(0,color)
  bg.addColorStop(.5,'#183944')
  bg.addColorStop(1,'#07121e')
  ctx.fillStyle=bg
  ctx.fillRect(0,0,900,1200)
  ctx.strokeStyle=gold
  for(const inset of [30,40])ctx.strokeRect(inset,inset,900-inset*2,1200-inset*2)
  ctx.save()
  ctx.translate(450,511)
  for(let i=0;i<144;i++){
    ctx.rotate(Math.PI/72)
    ctx.globalAlpha=i%12===0?.95:.4
    ctx.fillStyle=gold
    ctx.fillRect(-1,315,2,i%12===0?32:10)
    const y=100+(i*137)%295
    ctx.fillRect(0,y,i%5+1,i%5+1)
  }
  for(const r of [306,311,353]){
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke()
  }
  ctx.restore()
  const scene=new T.Scene()
  scene.environment=game.envMap
  const model=createTreasureMesh(t.id)
  model.rotation.y=-.36
  model.rotation.x=.18
  model.rotation.z=-.09
  const box=new T.Box3().setFromObject(model)
  model.position.sub(box.getCenter(new T.Vector3()))
  const span=Math.max(...box.getSize(new T.Vector3()).toArray())*1.24
  const cam=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,.01,50)
  cam.position.z=8
  const light=new T.DirectionalLight(0xffe8bf,3)
  light.position.set(3,4,5)
  scene.add(light,model,new T.HemisphereLight(0xffffff,0x809aba,1))
  const renderer=game.renderer
  const target=new T.WebGLRenderTarget(768,768,{samples:4})
  target.texture.colorSpace=T.SRGBColorSpace
  const old=renderer.getClearAlpha()
  const pixels=new Uint8Array(768*768*4)
  try{
    renderer.setClearAlpha(0)
    renderer.setRenderTarget(target)
    renderer.render(scene,cam)
    renderer.readRenderTargetPixels(target,0,0,768,768,pixels)
  }finally{
    renderer.setRenderTarget(null)
    renderer.setClearAlpha(old)
    target.dispose()
    model.traverse(o=>o.geometry?.dispose())
  }
  const layer=document.createElement('canvas')
  layer.width=layer.height=768
  layer.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer),768,768),0,0)
  ctx.save()
  ctx.translate(450,511);ctx.scale(1,-1)
  ctx.shadowBlur=45;ctx.shadowColor=color
  ctx.drawImage(layer,-315,-315,630,630)
  ctx.restore()
  ctx.textAlign='center'
  function label(str,y,size,ink=gold){
    ctx.fillStyle=ink;ctx.font='bold '+size+'px serif';ctx.fillText(str,450,y,780)
  }
  label('秘 境 寻 宝    /    '+t.realmName,114,32)
  label((record.foil?'星 辉 典 藏   ·   ':'')+rarity.name,918,32,color)
  label(t.name,1010,72,'#fff6da')
  label('★ '+record.stars+'     /     '+(record.quality?'最佳完整度 '+record.quality+'%':'珍藏版')+'     /     收集 '+record.count+' 件',1080,28)
  label(new Date(record.firstFoundAt).toLocaleDateString('zh-CN')+'   首次入阁',1130,22,'#a6c4c6')
  dialog.querySelector('a').href=canvas.toDataURL()
  dialog.querySelector('a').download=t.name+'.png'
  dialog.showModal()
}
