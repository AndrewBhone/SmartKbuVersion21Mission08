"""SMART KBU asset builder: paints ground.jpg from map.pdf, extracts shapes/trees/shuttle route -> data.json, crops photos."""
import numpy as np, json, os
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage as ndi
from skimage.morphology import disk, skeletonize, convex_hull_image
from skimage.graph import route_through_array
ROOT=Path(__file__).resolve().parents[1]
SOURCE_ROOT=Path(os.environ.get('KBU_SOURCE_DIR', ROOT)).expanduser().resolve()
OUTPUT_ROOT=Path(os.environ.get('KBU_OUTPUT_DIR', ROOT / 'assets')).expanduser().resolve()
OUTPUT_ROOT.mkdir(parents=True, exist_ok=True)
R=str(SOURCE_ROOT)+os.sep; O=str(OUTPUT_ROOT)+os.sep
MAP_SOURCE=SOURCE_ROOT / 'map_hi-1.png'
if not MAP_SOURCE.is_file():
    raise FileNotFoundError(f"Missing source map: {MAP_SOURCE}. Set KBU_SOURCE_DIR to the folder containing map_hi-1.png and the original building_detail/ assets.")
im=np.array(Image.open(MAP_SOURCE).convert('RGB')).astype(int); H,W=im.shape[:2]
M=lambda c:(np.abs(im-np.array(c)).sum(2)<12)
S=2;GW,GH=W*S,H*S
# ---------------- shapes ----------------
cls={'navy':(0,0,128),'field':(0,255,0),'garden':(0,128,0),'maroon':(128,0,0),'purple':(128,0,128),'teal':(0,128,128),'brown':(120,68,33),'red':(255,42,42)}
ids={('navy',124):'dA',('navy',138):'dB',('navy',156):'dC',('navy',171):'dD',('navy',177):'dE',('field',408):'fi',('field',547):'ft',('garden',726):'gd',('maroon',744):'ap1',('maroon',846):'ap2',('maroon',1591):'b1',('purple',957):'civ',('purple',1220):'bk1',('purple',1264):'bk2',('red',1065):'b3',('red',1419):'b2',('teal',1148):'tn1',('teal',1186):'tn2',('brown',1202):'tkd',('brown',1337):'pa',('brown',1359):'pb',('brown',1363):'pc',('brown',1373):'pd'}
shapes={};masks={}
for k,c in cls.items():
    lab,n=ndi.label(M(c))
    for i in range(1,n+1):
        m=lab==i;ys,xs=np.where(m)
        if len(xs)<250:continue
        key=next((v for (kk,cx),v in ids.items() if kk==k and abs(cx-xs.mean())<2),None)
        if not key:continue
        best=None
        for a in np.radians(np.arange(-14,14.5,.5)):
            u=xs*np.cos(a)+ys*np.sin(a);v=-xs*np.sin(a)+ys*np.cos(a)
            ar=(u.max()-u.min())*(v.max()-v.min())
            if best is None or ar<best[0]:best=(ar,a,u.min(),u.max(),v.min(),v.max())
        _,a,u0,u1,v0,v1=best
        shapes[key]=[round(float(xs.mean()),1),round(float(ys.mean()),1),round(float(u1-u0),1),round(float(v1-v0),1),round(float(a),4)]
        masks[key]=ndi.binary_fill_holes(m)
FP={'b1':(40,100),'b3':(38,112),'b2':(205,40),'dA':(150,34),'dB':(150,34),'dC':(150,34),'dD':(150,34),'dE':(150,34),'civ':(80,52),'tkd':(62,28),'ap1':(56,36),'ap2':(62,34),'pa':(15,34),'pb':(13,26),'pc':(26,32),'pd':(34,60)}
# ---------------- roads: from the redrawn map (map_new2.png: white roads on black) ----------------
# map_new1/new2 are the same schematic scaled x1.5026 (fitted on 23 building shapes, <=1.3 px error); the road image is offset (+7,-16) px from map_new1.
SC=1.5026;OFF=(7,-16);ROADSRC=Path(os.environ.get('KBU_ROADS', SOURCE_ROOT / 'roads_map.png')).expanduser()
if not ROADSRC.is_file(): raise FileNotFoundError(f'Missing roads map: {ROADSRC}')
rm=Image.open(ROADSRC).convert('L')
main=np.array(rm.transform((W,H),Image.AFFINE,(1/SC,0,OFF[0],0,1/SC,-1.8/SC+OFF[1]),resample=Image.BICUBIC))>110
pads=np.zeros((H,W),bool);fount=None
rd=np.array(Image.fromarray((main*255).astype(np.uint8)).resize((GW,GH),Image.BICUBIC).filter(ImageFilter.GaussianBlur(3.0)))>127   # smooth edges at 2x
roadb=np.array(Image.fromarray((rd*255).astype(np.uint8)).resize((W,H),Image.BOX))>127
# ---------------- ground ----------------
up=lambda m,r=1.1:np.array(Image.fromarray((m*255).astype(np.uint8)).resize((GW,GH),Image.LANCZOS).filter(ImageFilter.GaussianBlur(r)),float)[...,None]/255
rng=np.random.default_rng(7)
noise=lambda s:np.array(Image.fromarray(rng.integers(0,255,(GH//s,GW//s),dtype=np.uint8)).resize((GW,GH),Image.BICUBIC),float)[...,None]/255-.5
mix=lambda a,b,m:a*(1-m)+np.array(b,float)*m
def rect(cx,cy,u,v,a,grow=0):
    c,sn=np.cos(a),np.sin(a);P=[]
    for du,dv in [(-1,-1),(1,-1),(1,1),(-1,1)]:
        x=du*(u/2+grow);y=dv*(v/2+grow);P.append(((cx+x*c-y*sn)*S,(cy+x*sn+y*c)*S))
    return P
allm=main.copy()
for _m in masks.values():allm|=_m
campus=convex_hull_image(allm)
top=ndi.median_filter(np.array([(np.nonzero(main[:,x])[0].min() if main[:,x].any() else 0) for x in range(W)],float),size=41)
for x in range(W):campus[:int(max(top[x]-2,0)),x]=False
campus[0:190,1190:1430]=True
g=np.zeros((GH,GW,3))+np.array([108,116,108.])
g=mix(g,(96,146,74),up(campus,2))+noise(3)*6+noise(24)*14*up(campus)
pl=Image.new('L',(GW,GH),0);dr=ImageDraw.Draw(pl)
for k,(u,v) in FP.items():
    cx,cy,_,_,a=shapes[k];dr.polygon(rect(cx,cy,u,v,a,5),fill=255)
g=mix(g,(184,180,170),np.array(pl.filter(ImageFilter.GaussianBlur(1.6)),float)[...,None]/255)
fm=masks['fi']|masks['ft']
yy,xx=np.mgrid[0:GH,0:GW];stripe=((yy//(14*S))%2)[...,None]
g=mix(g,(70,150,60),up(fm))+stripe*up(fm)*np.array([9,14,6.])+noise(2)*8*up(fm)
lines=lambda m,a=4,b=6:ndi.binary_erosion(m,iterations=a)&~ndi.binary_erosion(m,iterations=b)
fl=lines(fm)
for k in ['fi','ft']:fl|=masks[k]&(np.abs(np.arange(H)[:,None]-masks[k].nonzero()[0].mean())<1.2)
g=mix(g,(240,244,238),up(fl,.6)*.9)
gm=masks['gd'];g=mix(g,(58,118,52),up(gm))+noise(2)*10*up(gm)
gp=Image.new('L',(GW,GH),0);dg=ImageDraw.Draw(gp)
for Pp in [[(612,320),(660,262),(735,232),(800,200),(870,175)],[(700,330),(720,262),(735,232)],[(610,200),(680,215),(735,232)],[(820,330),(800,270),(800,200)]]:
    dg.line([(x*S,y*S) for x,y in Pp],fill=255,width=7,joint='curve')
g=mix(g,(200,192,170),np.array(gp.filter(ImageFilter.GaussianBlur(1.5)),float)[...,None]/255*.9)
# courts: drawn as clean rectangles from the shapes (the schematic's text labels are ignored)
img=Image.fromarray(np.clip(g,0,255).astype(np.uint8)).convert('RGBA');ov=Image.new('RGBA',img.size,(0,0,0,0));d=ImageDraw.Draw(ov)
W_=(238,240,240,255)
for k,col in [('tn1',(36,92,168)),('tn2',(36,92,168)),('bk1',(196,104,58)),('bk2',(196,104,58))]:
    cx,cy,u,v,a=shapes[k];tn=k[0]=='t'
    d.polygon(rect(cx,cy,u,v,a,5),fill=(46,110,92,255));d.polygon(rect(cx,cy,u,v,a,0),fill=col+(255,))
    d.polygon(rect(cx,cy,u-4,v-4,a,0),outline=W_,width=2)
    for fr in ([0] if not tn else [0]):
        d.polygon(rect(cx,cy,u-4,1.2,a,0),fill=W_)                       # net / half-way line
    if tn:
        for s_ in (-.27,.27):
            c_,s2=np.cos(a),np.sin(a);o=s_*v;px,py=cx-o*s2,cy+o*c_
            d.polygon(rect(px,py,u-4,.9,a,0),fill=W_)
        d.polygon(rect(cx,cy,.9,v*.54,a,0),fill=W_)
    else:
        r=u*.17;d.ellipse(((cx-r)*S,(cy-r)*S,(cx+r)*S,(cy+r)*S),outline=W_,width=2)
# parking pads / fountain plaza: solid concrete, no kerb
pm=up(pads,.8)[...,0];pimg=Image.fromarray((pm*255).astype(np.uint8))
img=Image.alpha_composite(img,ov);g=np.array(img.convert('RGB'),float)
g=mix(g,(176,174,166),pm[...,None]*.95)
# roads: smoothed asphalt, kerb, sidewalk, dashed centre line
rd_in=ndi.distance_transform_edt(rd);rd_out=ndi.distance_transform_edt(~rd)
side=np.clip(9.5-rd_out,0,1)[...,None];kerb=np.clip(3.5-rd_out,0,1)[...,None];asp=np.clip(rd_in-rd_out+.5,0,1)[...,None]
g=mix(g,(196,194,186),side);g=mix(g,(224,222,216),kerb);g=mix(g,(58,60,66),asp)+(noise(2)*9+noise(30)*6)*asp
sk=skeletonize(rd)&(rd_in<30)
lab2,n2=ndi.label(sk,structure=np.ones((3,3)));sz2=ndi.sum(sk,lab2,range(1,n2+1))
sk=np.isin(lab2,[i+1 for i,s in enumerate(sz2) if s>=70])
ys,xs=np.nonzero(sk);keep=((xs+ys)//9)%3!=0
da=np.zeros((GH,GW),bool);da[ys[keep],xs[keep]]=True
g=mix(g,(238,232,170),np.array(Image.fromarray((ndi.binary_dilation(da)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6)),float)[...,None]/255*.85)
Image.fromarray(np.clip(g,0,255).astype(np.uint8)).save(O+'ground.jpg',quality=88)
# ---------------- trees (lawns only, clear of roads) ----------------
bm=np.zeros((H,W),bool)
for k in FP:bm|=masks[k]
free=campus&~ndi.binary_dilation(roadb,iterations=13)&~ndi.binary_dilation(bm,iterations=5)&~ndi.binary_dilation(fm,iterations=7)&~ndi.binary_dilation(pads,iterations=10)
for k,(u,v) in FP.items():
    cx,cy,_,_,a=shapes[k];t=Image.new('L',(W,H),0);ImageDraw.Draw(t).polygon([(p[0]/S,p[1]/S) for p in rect(cx,cy,u,v,a,12)],fill=255);free&=~(np.array(t)>0)
for k in ['tn1','tn2','bk1','bk2']:free&=~ndi.binary_dilation(masks[k],iterations=10)
free[100:200,1230:1330]=False   # keep the aircraft clear
free[240:300,1580:1720]=False   # B1 front lawn / fountain
ys,xs=np.nonzero(free);idx=rng.permutation(len(xs));tr=[]
for i in idx:
    x,y=xs[i],ys[i];mind=26 if not masks['gd'][y,x] else 17
    if all((x-a)**2+(y-b)**2>mind**2 for a,b in tr):tr.append((int(x),int(y)))
    if len(tr)>170:break
print('trees',len(tr))
# ---------------- shuttle route: Dom C-D gate -> Building 3 -> Building 2 ----------------
ed=ndi.distance_transform_edt(roadb);cost=np.where(roadb,1/(ed+.3),1e4)
def snap(x,y):
    ys,xs=np.nonzero(roadb);i=np.argmin((xs-x)**2+(ys-y)**2);return (int(ys[i]),int(xs[i]))
gate=snap(275,191);s3=snap(1062,190);s2=snap(1345,198)
p,_=route_through_array(cost,gate,s2,fully_connected=True,geometric=True)
pts=[(int(x),int(y)) for y,x in p[::20]]+[(p[-1][1],p[-1][0])]
print('gate',gate,'b3 stop',s3,'b2 stop',s2,'route pts',len(pts),pts[:3],'...',pts[-2:],'fountain pad',fount)
stops={'G':[gate[1],gate[0]],'B3':[s3[1],s3[0]],'B2':[s2[1],s2[0]]}
json.dump(dict(shapes=shapes,trees=tr,bus=pts,fp=FP,stops=stops,plane=[1285,138],fount=fount or [1633,268]),open(OUTPUT_ROOT/'data.json','w'))
# ---------------- photos ----------------
D=(436,86,1206,712);bd=R+'building_detail/'
ph={'b1':(R+'assets/building-1.png',None),'b2':(R+'assets/building-2.jpg',None),'plane':(R+'assets/building-3-and-airplane.webp',None),'garden':(R+'assets/kbu-garden-pool.jpg',None),'dorm':(R+'assets/kbu-dormitories.jpg',None),
'b3':(bd+'building_3/b3.png',D),'b4':(bd+'building_4CicilEngBuilding/B4Front.png',D),'park':(bd+'garden/g3.png',D),'train':(bd+'training_football_feild/Screenshot 2026-11-12 194820.png',D),
'court':(bd+'basketball/bk1.png',D),'shuttle':(bd+'building_2/sutter bus waiting.png',D),'pbld':(bd+'plane_building/pb2.png',D),'gate':(bd+'building_1/b1_5.png',D),'road':(bd+'DomABCDE/roadinfront of the doms.png',D)}
os.makedirs(OUTPUT_ROOT/'photos',exist_ok=True)
for k,(f,c) in ph.items():
    i=Image.open(f).convert('RGB')
    if c:i=i.crop(c)
    i.thumbnail((720,600));i.save(OUTPUT_ROOT/'photos'/f'{k}.webp',quality=80)
