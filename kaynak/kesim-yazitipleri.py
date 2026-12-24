import sys,os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
src,out=sys.argv[1:3]; os.makedirs(out,exist_ok=True)
W={'Cinzel':800,'Comfortaa':700,'DancingScript':700,'Montserrat':800,'Oswald':700,'PlayfairDisplay':700}
U=set(range(0x20,0x7f))|set(range(0xa0,0x180))|set(map(ord,'ʼˆ˜–—‘’‚“”„•…‹›€₺™−'))|{0x300,0x301,0x302,0x306,0x307,0x308,0x327,0x326,0x218,0x219,0x21a,0x21b}
for f in sorted(os.listdir(src)):
    n=f[:-4]; t=TTFont(f'{src}/{f}')
    if 'fvar' in t:
        t=instancer.instantiateVariableFont(t,{a.axisTag:(W.get(n,a.defaultValue) if a.axisTag=='wght' else a.defaultValue) for a in t['fvar'].axes})
    o=subset.Options(); o.hinting=False; o.layout_features=['kern','liga','calt','clig','rlig','ccmp','locl','mark','mkmk','curs']; o.name_IDs=[0,1,2,13,14]; o.notdef_outline=True; o.drop_tables+=['DSIG','STAT','avar']
    s=subset.Subsetter(o); s.populate(unicodes=U); s.subset(t); t.save(f'{out}/{n}.ttf')
    cm=t.getBestCmap(); print(n,os.path.getsize(f'{out}/{n}.ttf'),'eksik:',''.join(c for c in 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZabcçdefgğhıijklmnoöprsştuüvyzâîûQWX0123456789&.,-/+@!?:\'"()%₺' if ord(c) not in cm))
