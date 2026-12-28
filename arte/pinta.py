"""Pinta las piezas de mundo.glsl con la tarjeta gráfica y las entrega como imágenes de Pillow, con transparencia."""
import base64, os, re
from PIL import Image
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__)) + "/"
PAGINA = """<canvas id=c></canvas><script>
const c=document.getElementById('c'),g=c.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,alpha:true,premultipliedAlpha:false}),listos={},LADO=512;c.width=c.height=LADO;let p,u;
function programa(clave,fuente){if(!listos[clave]){const q=g.createProgram();for(const [t,s] of [[g.VERTEX_SHADER,`#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0,1);}`],[g.FRAGMENT_SHADER,fuente]]){const h=g.createShader(t);g.shaderSource(h,s);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))return g.getShaderInfoLog(h);g.attachShader(q,h);}
g.linkProgram(q);if(!g.getProgramParameter(q,g.LINK_STATUS))return g.getProgramInfoLog(q);const v={};for(const n of ['R','ESQ','CORRE','MPP','PER','GIRO','NS'])v[n]=g.getUniformLocation(q,n);listos[clave]=[q,v];}
[p,u]=listos[clave];g.useProgram(p);return 'ok';}
g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);g.viewport(0,0,LADO,LADO);
function imagen(w,h,x0,y0,mpp,per,giro,ns){const s=new Uint8Array(w*h*4),b=new Uint8Array(LADO*LADO*4);g.uniform2f(u.R,w,h);g.uniform2f(u.ESQ,x0,y0);g.uniform1f(u.MPP,mpp);g.uniform1f(u.PER,per);g.uniform1f(u.GIRO,giro);g.uniform1i(u.NS,ns);
for(let y=0;y<h;y+=LADO)for(let x=0;x<w;x+=LADO){g.uniform2f(u.CORRE,x,y);g.drawArrays(g.TRIANGLES,0,3);const a=Math.min(LADO,w-x),e=Math.min(LADO,h-y);g.readPixels(0,0,a,e,g.RGBA,g.UNSIGNED_BYTE,b);for(let j=0;j<e;j++)s.set(b.subarray(j*a*4,(j+1)*a*4),((h-1-y-j)*w+x)*4);}
let t='';for(let i=0;i<s.length;i+=32768)t+=String.fromCharCode.apply(null,s.subarray(i,i+32768));return btoa(t);}
</script>"""


class Pintor:
    """`with Pintor() as p: p.pinta("PISTA", mundo=0, ancho=…)`"""
    def __enter__(self):
        self.fuente = open(AQUI + "mundo.glsl", encoding="utf-8").read(); self.pw = sync_playwright().start()
        self.nav = self.pw.chromium.launch(args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]); self.pag = self.nav.new_page(); self.pag.set_content(PAGINA); return self

    def __exit__(self, *_):
        self.nav.close(); self.pw.stop()

    def pinta(self, pieza, mundo, ancho, alto, x0, y0, mpp, per=20., giro=0., muestras=12):
        fuente = self.fuente.replace("#version 300 es\n", f"#version 300 es\n#define PIEZA {pieza}\n#define MUNDO {mundo}\n", 1)
        r = self.pag.evaluate("a=>programa(...a)", [f"{pieza}-{mundo}", fuente]); assert r == "ok", f"{pieza}: {r}"
        return Image.frombytes("RGBA", (ancho, alto), base64.b64decode(self.pag.evaluate("a=>imagen(...a)", [ancho, alto, x0, y0, mpp, per, giro, muestras])))
