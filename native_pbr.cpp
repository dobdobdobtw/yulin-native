#include "native_pbr.hpp"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <map>
#include <sstream>
#include <string>
#include <vector>

#define STB_IMAGE_IMPLEMENTATION
#include "third_party_stb_image.h"

namespace yulin {
using GetProc = void* (*)(const char*);
#define GLFN(ret, name, args) ret (APIENTRY *name) args = nullptr
struct NativePbrRenderer::GLFunctions {
    GLFN(GLuint, CreateShader, (GLenum)); GLFN(void, ShaderSource, (GLuint, GLsizei, const GLchar* const*, const GLint*));
    GLFN(void, CompileShader, (GLuint)); GLFN(void, GetShaderiv, (GLuint, GLenum, GLint*)); GLFN(void, GetShaderInfoLog, (GLuint, GLsizei, GLsizei*, GLchar*));
    GLFN(void, DeleteShader, (GLuint)); GLFN(GLuint, CreateProgram, (void)); GLFN(void, AttachShader, (GLuint, GLuint)); GLFN(void, LinkProgram, (GLuint));
    GLFN(void, GetProgramiv, (GLuint, GLenum, GLint*)); GLFN(void, GetProgramInfoLog, (GLuint, GLsizei, GLsizei*, GLchar*)); GLFN(void, DeleteProgram, (GLuint)); GLFN(void, UseProgram, (GLuint));
    GLFN(GLint, GetUniformLocation, (GLuint, const GLchar*)); GLFN(void, UniformMatrix4fv, (GLint, GLsizei, GLboolean, const GLfloat*)); GLFN(void, Uniform3fv, (GLint, GLsizei, const GLfloat*)); GLFN(void, Uniform1i, (GLint, GLint));
    GLFN(void, GenVertexArrays, (GLsizei, GLuint*)); GLFN(void, BindVertexArray, (GLuint)); GLFN(void, DeleteVertexArrays, (GLsizei, const GLuint*));
    GLFN(void, GenBuffers, (GLsizei, GLuint*)); GLFN(void, BindBuffer, (GLenum, GLuint)); GLFN(void, BufferData, (GLenum, GLsizeiptr, const void*, GLenum)); GLFN(void, DeleteBuffers, (GLsizei, const GLuint*));
    GLFN(void, EnableVertexAttribArray, (GLuint)); GLFN(void, VertexAttribPointer, (GLuint, GLint, GLenum, GLboolean, GLsizei, const void*));
    GLFN(void, GenTextures, (GLsizei, GLuint*)); GLFN(void, BindTexture, (GLenum, GLuint)); GLFN(void, DeleteTextures, (GLsizei, const GLuint*)); GLFN(void, TexImage2D, (GLenum, GLint, GLint, GLsizei, GLsizei, GLint, GLenum, GLenum, const void*));
    GLFN(void, TexParameteri, (GLenum, GLenum, GLint)); GLFN(void, GenerateMipmap, (GLenum)); GLFN(void, ActiveTexture, (GLenum));
    GLFN(void, Viewport, (GLint, GLint, GLsizei, GLsizei)); GLFN(void, Enable, (GLenum)); GLFN(void, CullFace, (GLenum)); GLFN(void, DepthFunc, (GLenum));
    GLFN(void, DrawArrays, (GLenum, GLint, GLsizei)); GLFN(void, ClearColor, (GLfloat, GLfloat, GLfloat, GLfloat)); GLFN(void, Clear, (GLbitfield));
};
#undef GLFN
namespace {
#define LOAD(n) (g.n = reinterpret_cast<decltype(g.n)>(SDL_GL_GetProcAddress("gl" #n)))
static bool loadFunctions(NativePbrRenderer::GLFunctions& g) {
#define L(n) if (!LOAD(n)) { std::fprintf(stderr, "native_pbr: missing OpenGL function gl%s\n", #n); return false; }
    L(CreateShader); L(ShaderSource); L(CompileShader); L(GetShaderiv); L(GetShaderInfoLog); L(DeleteShader); L(CreateProgram); L(AttachShader); L(LinkProgram); L(GetProgramiv); L(GetProgramInfoLog); L(DeleteProgram); L(UseProgram);
    L(GetUniformLocation); L(UniformMatrix4fv); L(Uniform3fv); L(Uniform1i); L(GenVertexArrays); L(BindVertexArray); L(DeleteVertexArrays); L(GenBuffers); L(BindBuffer); L(BufferData); L(DeleteBuffers); L(EnableVertexAttribArray); L(VertexAttribPointer);
    L(GenTextures); L(BindTexture); L(DeleteTextures); L(TexImage2D); L(TexParameteri); L(GenerateMipmap); L(ActiveTexture); L(Viewport); L(Enable); L(CullFace); L(DepthFunc); L(DrawArrays); L(ClearColor); L(Clear);
#undef L
    return true;
}
static GLuint makeShader(NativePbrRenderer::GLFunctions& g, GLenum type, const char* source) {
    GLuint s=g.CreateShader(type); const GLchar* src=source; g.ShaderSource(s,1,&src,nullptr); g.CompileShader(s); GLint ok=0; g.GetShaderiv(s,GL_COMPILE_STATUS,&ok);
    if(!ok){char log[2048]{};g.GetShaderInfoLog(s,sizeof(log),nullptr,log);std::fprintf(stderr,"native_pbr shader: %s\n",log);g.DeleteShader(s);return 0;} return s;
}
static GLuint makeProgram(NativePbrRenderer::GLFunctions& g) {
    static const char* vs=R"GLSL(#version 330 core
layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=2) in vec2 aUv; layout(location=3) in vec4 aTangent;
uniform mat4 uView,uProjection,uModel; out vec3 vWorld; out vec2 vUv; out mat3 vTbn;
void main(){ vec3 n=normalize(mat3(uModel)*aNormal); vec3 t=normalize(mat3(uModel)*aTangent.xyz); t=normalize(t-dot(t,n)*n); vTbn=mat3(t,cross(n,t)*aTangent.w,n); vWorld=(uModel*vec4(aPosition,1)).xyz; vUv=aUv; gl_Position=uProjection*uView*vec4(vWorld,1); }
)GLSL";
    static const char* fs=R"GLSL(#version 330 core
in vec3 vWorld; in vec2 vUv; in mat3 vTbn; layout(location=0) out vec4 outColor;
uniform sampler2D uBaseColor,uNormal,uOrm; uniform vec3 uCamera,uLight;
const float PI=3.14159265; vec3 F(vec3 f0,float x){return f0+(1-f0)*pow(1-x,5);}
void main(){ vec3 albedo=pow(texture(uBaseColor,vUv).rgb,vec3(2.2)); vec3 n=normalize(vTbn*(texture(uNormal,vUv).xyz*2-1)); vec3 l=normalize(-uLight), v=normalize(uCamera-vWorld), h=normalize(l+v); float ndl=max(dot(n,l),0), ndv=max(dot(n,v),0), ndh=max(dot(n,h),0), vdh=max(dot(v,h),0); vec3 orm=texture(uOrm,vUv).rgb; float ao=orm.r, rough=max(orm.g,.045), metal=orm.b; vec3 f0=mix(vec3(.04),albedo,metal); float a=rough*rough, d=a*a/(PI*pow(ndh*ndh*(a*a-1)+1,2)); float k=(rough+1)*(rough+1)/8; float gv=ndv/(ndv*(1-k)+k), gl=ndl/(ndl*(1-k)+k); vec3 spec=d*gv*gl*F(f0,vdh)/max(4*ndv*ndl,.001); vec3 diff=(1-metal)*albedo/PI; vec3 color=(diff+spec)*ndl*vec3(4.0,3.6,3.1)+albedo*.025*ao; color=color/(color+1); outColor=vec4(pow(color,vec3(1./2.2)),1); }
)GLSL";
    GLuint v=makeShader(g,GL_VERTEX_SHADER,vs),f=makeShader(g,GL_FRAGMENT_SHADER,fs);if(!v||!f)return 0;GLuint p=g.CreateProgram();g.AttachShader(p,v);g.AttachShader(p,f);g.LinkProgram(p);g.DeleteShader(v);g.DeleteShader(f);GLint ok=0;g.GetProgramiv(p,GL_LINK_STATUS,&ok);if(!ok){char log[2048]{};g.GetProgramInfoLog(p,sizeof(log),nullptr,log);std::fprintf(stderr,"native_pbr link: %s\n",log);g.DeleteProgram(p);return 0;}return p;
}

struct Json { enum Type {Null,Number,String,Object,Array} type=Null; double number=0; std::string string; std::map<std::string,Json> object; std::vector<Json> array;
    const Json* key(const char* k) const {auto i=object.find(k);return i==object.end()?nullptr:&i->second;} const Json* at(size_t n) const{return n<array.size()?&array[n]:nullptr;}
    int integer(int d=-1) const{return type==Number?static_cast<int>(number):d;}
};
class JsonParser { const char* p; public: explicit JsonParser(const std::string& s):p(s.c_str()){} Json parse(){skip();return value();} private:
    void skip(){while(*p&&static_cast<unsigned char>(*p)<=32)++p;} Json value(){skip();if(*p=='{')return object();if(*p=='[')return array();if(*p=='"')return Json{Json::String,0,str(),{}, {}};if(*p=='-'||(*p>='0'&&*p<='9')){char* e=nullptr;double n=std::strtod(p,&e);p=e;Json j;j.type=Json::Number;j.number=n;return j;}if(std::strncmp(p,"true",4)==0){p+=4;Json j;j.type=Json::Number;j.number=1;return j;}p+=std::min<size_t>(5,std::strlen(p));return {};}
    std::string str(){++p;std::string s;while(*p&&*p!='"'){if(*p=='\\'){++p;if(*p=='n')s+='\n';else if(*p=='t')s+='\t';else s+=*p;}else s+=*p;++p;}if(*p=='"')++p;return s;}
    Json object(){Json j;j.type=Json::Object;++p;skip();while(*p&&*p!='}'){std::string k=str();skip();if(*p==':')++p;j.object[k]=value();skip();if(*p==','){++p;skip();}}if(*p=='}')++p;return j;}
    Json array(){Json j;j.type=Json::Array;++p;skip();while(*p&&*p!=']'){j.array.push_back(value());skip();if(*p==','){++p;skip();}}if(*p==']')++p;return j;}
};
static const Json* path(const Json& root, const char* a) { const Json* j=&root; for(size_t n=0;a[n];++n){ if(a[n]=='.') continue; if(a[n]=='['){size_t k=0;while(a[++n]!=']')k=k*10+size_t(a[n]-'0');j=j->at(k);} else {std::string key;while(a[n]&&a[n]!='.'&&a[n]!='[')key+=a[n++];if(a[n])--n;j=j->key(key.c_str());} if(!j)return nullptr;} return j; }
static uint32_t u32(const unsigned char* p){return uint32_t(p[0])|uint32_t(p[1])<<8|uint32_t(p[2])<<16|uint32_t(p[3])<<24;}
static size_t csize(int t){return t==5121||t==5125?1:(t==5123||t==5122?2:4);}
static float scalar(const unsigned char* p,int type,bool norm){double v=0;switch(type){case 5120:v=*reinterpret_cast<const int8_t*>(p);if(norm)v=std::max(-1.0,v/127.0);break;case 5121:v=*p;if(norm)v/=255.0;break;case 5122:v=*reinterpret_cast<const int16_t*>(p);if(norm)v=std::max(-1.0,v/32767.0);break;case 5123:v=*reinterpret_cast<const uint16_t*>(p);if(norm)v/=65535.0;break;case 5125:v=*reinterpret_cast<const uint32_t*>(p);break;case 5126:v=*reinterpret_cast<const float*>(p);break;default:break;}return float(v);}
static GLuint texture(NativePbrRenderer::GLFunctions& g,const unsigned char* bytes,size_t size,const unsigned char* fallback,int internal){int w=0,h=0,n=0;unsigned char* pix=bytes?stbi_load_from_memory(bytes,int(size),&w,&h,&n,4):nullptr;GLuint t=0;g.GenTextures(1,&t);g.BindTexture(GL_TEXTURE_2D,t);g.TexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_LINEAR);g.TexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);g.TexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_REPEAT);g.TexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_REPEAT);g.TexImage2D(GL_TEXTURE_2D,0,internal,pix?w:1,pix?h:1,0,GL_RGBA,GL_UNSIGNED_BYTE,pix?pix:fallback);g.GenerateMipmap(GL_TEXTURE_2D);if(pix)stbi_image_free(pix);return t;}
} // namespace

NativePbrRenderer::~NativePbrRenderer(){shutdown();}
NativePbrRenderer::Matrix4 NativePbrRenderer::identity(){Matrix4 m{};m[0]=m[5]=m[10]=m[15]=1;return m;}
bool NativePbrRenderer::init(SDL_Window* w){shutdown();if(!w)return false;window_=w;gl_=new GLFunctions();if(!loadFunctions(*gl_)){delete gl_;gl_=nullptr;return false;}program_=makeProgram(*gl_);if(!program_){shutdown();return false;}uView_=gl_->GetUniformLocation(program_,"uView");uProjection_=gl_->GetUniformLocation(program_,"uProjection");uModel_=gl_->GetUniformLocation(program_,"uModel");uCamera_=gl_->GetUniformLocation(program_,"uCamera");uLight_=gl_->GetUniformLocation(program_,"uLight");uBaseColor_=gl_->GetUniformLocation(program_,"uBaseColor");uNormal_=gl_->GetUniformLocation(program_,"uNormal");uOrm_=gl_->GetUniformLocation(program_,"uOrm");initialized_=true;return true;}
void NativePbrRenderer::releaseGeometry(){if(!gl_)return;if(vbo_)gl_->DeleteBuffers(1,&vbo_);if(vao_)gl_->DeleteVertexArrays(1,&vao_);vbo_=vao_=0;vertices_.clear();indexCount_=0;}
void NativePbrRenderer::releaseTextures(){if(!gl_)return;GLuint t[3]={baseColor_,normalMap_,ormMap_};gl_->DeleteTextures(3,t);baseColor_=normalMap_=ormMap_=0;}
void NativePbrRenderer::shutdown(){if(gl_){releaseGeometry();releaseTextures();if(program_)gl_->DeleteProgram(program_);delete gl_;gl_=nullptr;}program_=0;initialized_=false;window_=nullptr;}

bool NativePbrRenderer::loadGlb(const char* pathName){
    if (!initialized_ || !pathName) return false;
    std::ifstream in(pathName, std::ios::binary);
    if (!in) return false;
    std::vector<unsigned char> file((std::istreambuf_iterator<char>(in)), {});
    if (file.size() < 20 || u32(file.data()) != 0x46546c67u || u32(file.data() + 4) != 2) return false;
    size_t off=12,jsonOff=0,jsonLen=0,binOff=0,binLen=0;while(off+8<=file.size()){uint32_t len=u32(file.data()+off),type=u32(file.data()+off+4);off+=8;if(off+len>file.size())return false;if(type==0x4e4f534au){jsonOff=off;jsonLen=len;}else if(type==0x004e4942u){binOff=off;binLen=len;}off+=len;}if(!jsonLen||!binLen)return false;
    std::string json(reinterpret_cast<const char*>(file.data()+jsonOff),jsonLen);Json root=JsonParser(json).parse();const Json* prim=path(root,"meshes[0].primitives[0]");if(!prim||!prim->key("attributes"))return false;const Json* buffers=root.key("bufferViews");const Json* accessors=root.key("accessors");if(!buffers||!accessors)return false;
    auto accessorBytes=[&](int ai,size_t& count,size_t& stride,int& ct,bool& norm)->const unsigned char*{const Json* a=accessors->at(ai);if(!a)return nullptr;int bv=a->key("bufferView")?a->key("bufferView")->integer(-1):-1;if(bv<0)return nullptr;const Json* view=buffers->at(bv);if(!view)return nullptr;size_t bo=view->key("byteOffset")?size_t(view->key("byteOffset")->integer(0)):0;size_t ao=a->key("byteOffset")?size_t(a->key("byteOffset")->integer(0)):0;count=a->key("count")?size_t(a->key("count")->integer(0)):0;ct=a->key("componentType")?a->key("componentType")->integer(0):0;norm=a->key("normalized")&&a->key("normalized")->number!=0;const Json* typ=a->key("type");size_t packed=0;if(typ&&typ->type==Json::String){const std::string& name=typ->string;packed=name=="SCALAR"?1:name=="VEC2"?2:name=="VEC3"?3:name=="VEC4"?4:0;}stride=view->key("byteStride")?size_t(view->key("byteStride")->integer(0)):packed*csize(ct);return binOff+bo+ao<file.size()?file.data()+binOff+bo+ao:nullptr;};
    const Json* attrs=prim->key("attributes");auto aid=[&](const char* k){const Json* x=attrs->key(k);return x?x->integer(-1):-1;};int pi=aid("POSITION"),ni=aid("NORMAL"),ui=aid("TEXCOORD_0");if(pi<0)return false;size_t pc=0,ps=0;int pct=0;bool pn=false;const unsigned char* pp=accessorBytes(pi,pc,ps,pct,pn);if(!pp||pct!=5126)return false;size_t nc=0,ns=0,uc=0,us=0;int nct=0,uct=0;bool nn=false,un=false;const unsigned char* np=ni>=0?accessorBytes(ni,nc,ns,nct,nn):nullptr;const unsigned char* up=ui>=0?accessorBytes(ui,uc,us,uct,un):nullptr;
    std::vector<uint32_t> indices;const Json* ix=prim->key("indices");if(ix){size_t c=0,s=0;int ct=0;bool no=false;const unsigned char* ip=accessorBytes(ix->integer(-1),c,s,ct,no);if(!ip||!(ct==5121||ct==5123||ct==5125))return false;indices.resize(c);for(size_t i=0;i<c;++i)indices[i]=uint32_t(scalar(ip+i*s,ct,false));}else{indices.resize(pc);for(size_t i=0;i<pc;++i)indices[i]=uint32_t(i);}if(indices.size()%3)return false;
    releaseGeometry();vertices_.reserve(indices.size());for(uint32_t id:indices){if(id>=pc)return false;Vertex v{};const unsigned char* p=pp+id*ps;for(int k=0;k<3;++k)v.position[k]=scalar(p+k*4,5126,false);if(np&&id<nc){const unsigned char* q=np+id*ns;for(int k=0;k<3;++k)v.normal[k]=scalar(q+k*4,5126,nn);}else v.normal[1]=1;if(up&&id<uc){const unsigned char* q=up+id*us;v.uv[0]=scalar(q,uct,un);v.uv[1]=scalar(q+csize(uct),uct,un);}v.tangent[0]=1;v.tangent[3]=1;vertices_.push_back(v);}
    for(size_t i=0;i+2<vertices_.size();i+=3){Vertex&a=vertices_[i];Vertex&b=vertices_[i+1];Vertex&c=vertices_[i+2];float e1[3],e2[3];for(int k=0;k<3;++k){e1[k]=b.position[k]-a.position[k];e2[k]=c.position[k]-a.position[k];}float du1=b.uv[0]-a.uv[0],dv1=b.uv[1]-a.uv[1],du2=c.uv[0]-a.uv[0],dv2=c.uv[1]-a.uv[1],r=du1*dv2-du2*dv1;float t[3]={r?(e1[0]*dv2-e2[0]*dv1)/r:1,r?(e1[1]*dv2-e2[1]*dv1)/r:0,r?(e1[2]*dv2-e2[2]*dv1)/r:0};for(size_t j=i;j<i+3;++j){std::copy(t,t+3,vertices_[j].tangent);vertices_[j].tangent[3]=1;}}
    gl_->GenVertexArrays(1,&vao_);gl_->BindVertexArray(vao_);gl_->GenBuffers(1,&vbo_);gl_->BindBuffer(GL_ARRAY_BUFFER,vbo_);gl_->BufferData(GL_ARRAY_BUFFER,vertices_.size()*sizeof(Vertex),vertices_.data(),GL_STATIC_DRAW);for(int i=0;i<4;++i){gl_->EnableVertexAttribArray(i);gl_->VertexAttribPointer(i,i==0?3:i==1?3:i==2?2:4,GL_FLOAT,GL_FALSE,sizeof(Vertex),reinterpret_cast<void*>(i==0?0:i==1?12:i==2?24:32));}
    const unsigned char white[4]={255,255,255,255},flat[4]={128,128,255,255},ormFallback[4]={255,204,0,255};auto imageTexture=[&](const char* materialPath,const unsigned char* fallback,int internal){const Json* m=root.key("materials");const Json* mat=m?m->at(0):nullptr;const Json* texInfo=mat?path(*mat,materialPath):nullptr;int ti=texInfo&&texInfo->key("index")?texInfo->key("index")->integer(-1):-1;const Json* texs=root.key("textures");const Json* tex=texs&&ti>=0?texs->at(ti):nullptr;int si=tex&&tex->key("source")?tex->key("source")->integer(-1):-1;const Json* imgs=root.key("images");const Json* img=imgs&&si>=0?imgs->at(si):nullptr;int bv=img&&img->key("bufferView")?img->key("bufferView")->integer(-1):-1;const Json* views=bv>=0?buffers->at(bv):nullptr;size_t bo=views&&views->key("byteOffset")?size_t(views->key("byteOffset")->integer(0)):0;size_t len=views&&views->key("byteLength")?size_t(views->key("byteLength")->integer(0)):0;return (views&&binOff+bo+len<=file.size())?texture(*gl_,file.data()+binOff+bo,len,fallback,internal):texture(*gl_,nullptr,0,fallback,internal);};
    releaseTextures();baseColor_=imageTexture("pbrMetallicRoughness.baseColorTexture",white,GL_SRGB8_ALPHA8);normalMap_=imageTexture("normalTexture",flat,GL_RGBA8);ormMap_=imageTexture("pbrMetallicRoughness.metallicRoughnessTexture",ormFallback,GL_RGBA8);indexCount_=int(vertices_.size());return !vertices_.empty();
}

bool NativePbrRenderer::loadObjWithMaps(const char*,const char*,const char*,const char*){std::fprintf(stderr,"native_pbr: OBJ/BMP loading is disabled; use loadGlb\n");return false;}
void NativePbrRenderer::render(const Matrix4& view,const Matrix4& projection,const Matrix4& model,int w,int h,Vec3 camera,Vec3 light){if(!loaded())return;if(w>0&&h>0)gl_->Viewport(0,0,w,h);gl_->Enable(GL_DEPTH_TEST);gl_->DepthFunc(GL_LESS);gl_->Enable(GL_CULL_FACE);gl_->CullFace(GL_BACK);gl_->UseProgram(program_);gl_->UniformMatrix4fv(uView_,1,GL_FALSE,view.data());gl_->UniformMatrix4fv(uProjection_,1,GL_FALSE,projection.data());gl_->UniformMatrix4fv(uModel_,1,GL_FALSE,model.data());gl_->Uniform3fv(uCamera_,1,camera.data());gl_->Uniform3fv(uLight_,1,light.data());gl_->ActiveTexture(GL_TEXTURE0);gl_->BindTexture(GL_TEXTURE_2D,baseColor_);gl_->Uniform1i(uBaseColor_,0);gl_->ActiveTexture(GL_TEXTURE1);gl_->BindTexture(GL_TEXTURE_2D,normalMap_);gl_->Uniform1i(uNormal_,1);gl_->ActiveTexture(GL_TEXTURE2);gl_->BindTexture(GL_TEXTURE_2D,ormMap_);gl_->Uniform1i(uOrm_,2);gl_->BindVertexArray(vao_);gl_->DrawArrays(GL_TRIANGLES,0,indexCount_);}
} // namespace yulin
