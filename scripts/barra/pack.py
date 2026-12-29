import glob,os,sys
from PIL import Image,ImageFilter
import numpy as np
A='../../assets/'; F=sorted(glob.glob('f/*.png')); fr=[Image.open(f).convert('RGBA') for f in F]
fr[0].save(A+'barra-parada.webp',quality=88)
fr[0].save(A+'barra.webp',save_all=True,append_images=fr[1:],duration=66,loop=0,quality=68,method=4,minimize_size=False)
# média de todos os quadros, desfocada: é o que se vê através do vidro
arr=np.zeros((fr[0].height,fr[0].width,4),float)
for f in fr:
    a=np.asarray(f,float)/255; arr+=np.dstack([a[...,:3]*a[...,3:],a[...,3:]])
arr/=len(fr); im=np.dstack([np.where(arr[...,3:]>0,arr[...,:3]/np.maximum(arr[...,3:],1e-6),0),arr[...,3:]])
pre=[Image.fromarray((arr[...,k]*255).astype('uint8')).filter(ImageFilter.GaussianBlur(26)) for k in range(4)]
p=np.stack([np.asarray(q,float) for q in pre],2)/255; al=p[...,3:]; rgb=np.clip(p[...,:3]/np.maximum(al,1e-3),0,1); al=np.clip(al*1.25,0,1)
Image.fromarray((np.dstack([rgb,al])*255).astype('uint8')).resize((240,240)).save(A+'barra-fosca.webp',quality=85)
for f in ('barra.webp','barra-parada.webp','barra-fosca.webp'): print(f,os.path.getsize(A+f)//1024,'KB')
