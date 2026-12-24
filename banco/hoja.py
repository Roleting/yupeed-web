import sys
from PIL import Image
pre,noms,cols,w=sys.argv[1],sys.argv[2].split(','),int(sys.argv[3]),int(sys.argv[4])
ims=[Image.open(f'{pre}-{n}.png').convert('RGB') for n in noms]; h=int(w*ims[0].height/ims[0].width); f=(len(ims)+cols-1)//cols
W=Image.new('RGB',(cols*w,f*h),(90,90,90))
for i,k in enumerate(ims): W.paste(k.resize((w,h),Image.LANCZOS),((i%cols)*w,(i//cols)*h))
W.save(f'{pre}-hoja.png'); print(W.size)
