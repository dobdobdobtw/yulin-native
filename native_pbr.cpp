#include "native_pbr.hpp"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <vector>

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
    GLFN(void, Viewport, (GLint, GLint, GLsizei, GLsizei)); GLFN(void, Enable, (GLenum)); GLFN(void, Disable, (GLenum)); GLFN(void, CullFace, (GLenum)); GLFN(void, DepthFunc, (GLenum));
    GLFN(void, DrawArrays, (GLenum, GLint, GLsizei)); GLFN(void, ClearColor, (GLfloat, GLfloat, GLfloat, GLfloat)); GLFN(void, Clear, (GLbitfield));
};
#undef GLFN
namespace {
#define LOAD(n) (g.n = reinterpret_cast<decltype(g.n)>(SDL_GL_GetProcAddress("gl" #n)))

static bool loadFunctions(NativePbrRenderer::GLFunctions& g) {
#define L(n) if (!LOAD(n)) { std::fprintf(stderr, "native_pbr: missing OpenGL function gl%s\n", #n); return false; }
    L(CreateShader); L(ShaderSource); L(CompileShader); L(GetShaderiv); L(GetShaderInfoLog); L(DeleteShader); L(CreateProgram); L(AttachShader); L(LinkProgram); L(GetProgramiv); L(GetProgramInfoLog); L(DeleteProgram); L(UseProgram);
    L(GetUniformLocation); L(UniformMatrix4fv); L(Uniform3fv); L(Uniform1i); L(GenVertexArrays); L(BindVertexArray); L(DeleteVertexArrays); L(GenBuffers); L(BindBuffer); L(BufferData); L(DeleteBuffers); L(EnableVertexAttribArray); L(VertexAttribPointer);
    L(GenTextures); L(BindTexture); L(DeleteTextures); L(TexImage2D); L(TexParameteri); L(GenerateMipmap); L(ActiveTexture); L(Viewport); L(Enable); L(Disable); L(CullFace); L(DepthFunc); L(DrawArrays); L(ClearColor); L(Clear);
#undef L
    return true;
}

static GLuint makeShader(NativePbrRenderer::GLFunctions& g, GLenum type, const char* source) {
    const GLuint s = g.CreateShader(type); const GLchar* src = source; g.ShaderSource(s, 1, &src, nullptr); g.CompileShader(s);
    GLint ok = 0; g.GetShaderiv(s, GL_COMPILE_STATUS, &ok); if (!ok) { char log[2048]{}; g.GetShaderInfoLog(s, sizeof(log), nullptr, log); std::fprintf(stderr, "native_pbr shader: %s\n", log); g.DeleteShader(s); return 0; } return s;
}
static GLuint makeProgram(NativePbrRenderer::GLFunctions& g) {
    static const char* vs = R"GLSL(#version 330 core
layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=2) in vec2 aUv; layout(location=3) in vec4 aTangent;
uniform mat4 uView,uProjection,uModel; out vec3 vWorld; out vec2 vUv; out mat3 vTbn;
void main(){ vec3 n=normalize(mat3(uModel)*aNormal); vec3 t=normalize(mat3(uModel)*aTangent.xyz); t=normalize(t-dot(t,n)*n); vTbn=mat3(t,cross(n,t)*aTangent.w,n); vWorld=(uModel*vec4(aPosition,1)).xyz; vUv=aUv; gl_Position=uProjection*uView*vec4(vWorld,1); }
)GLSL";
    static const char* fs = R"GLSL(#version 330 core
in vec3 vWorld; in vec2 vUv; in mat3 vTbn; layout(location=0) out vec4 outColor;
uniform sampler2D uBaseColor,uNormal,uOrm; uniform vec3 uCamera,uLight;
const float PI=3.14159265; vec3 F(vec3 f0,float x){return f0+(1-f0)*pow(1-x,5);}
void main(){ vec3 albedo=pow(texture(uBaseColor,vUv).rgb,vec3(2.2)); vec3 n=normalize(vTbn*(texture(uNormal,vUv).xyz*2-1)); vec3 l=normalize(-uLight), v=normalize(uCamera-vWorld), h=normalize(l+v); float ndl=max(dot(n,l),0), ndv=max(dot(n,v),0), ndh=max(dot(n,h),0), vdh=max(dot(v,h),0); vec3 orm=texture(uOrm,vUv).rgb; float ao=orm.r, rough=max(orm.g,.045), metal=orm.b; vec3 f0=mix(vec3(.04),albedo,metal); float a=rough*rough, d=a*a/(PI*pow(ndh*ndh*(a*a-1)+1,2)); float k=(rough+1)*(rough+1)/8; float gv=ndv/(ndv*(1-k)+k), gl=ndl/(ndl*(1-k)+k); vec3 spec=d*gv*gl*F(f0,vdh)/max(4*ndv*ndl,.001); vec3 diff=(1-metal)*albedo/PI; vec3 color=(diff+spec)*ndl*vec3(4.0,3.6,3.1)+albedo*.025*ao; color=color/(color+1); outColor=vec4(pow(color,vec3(1./2.2)),1); }
)GLSL";
    GLuint v=makeShader(g,GL_VERTEX_SHADER,vs), f=makeShader(g,GL_FRAGMENT_SHADER,fs); if(!v||!f)return 0; GLuint p=g.CreateProgram(); g.AttachShader(p,v);g.AttachShader(p,f);g.LinkProgram(p);g.DeleteShader(v);g.DeleteShader(f);GLint ok=0;g.GetProgramiv(p,GL_LINK_STATUS,&ok);if(!ok){char log[2048]{};g.GetProgramInfoLog(p,sizeof(log),nullptr,log);std::fprintf(stderr,"native_pbr link: %s\n",log);g.DeleteProgram(p);return 0;}return p;
}
static std::string token(const std::string& s,int i){std::stringstream ss(s);std::string x;for(int n=0;n<=i&&std::getline(ss,x,'/');++n){}return x;}
static int idx(const std::string& x,int count){int i=std::stoi(x);return i<0?count+i:i-1;}
static GLuint loadBmp(NativePbrRenderer::GLFunctions& g,const char* path, const unsigned char* fallback) {
    SDL_Surface* src=path&&*path?SDL_LoadBMP(path):nullptr; SDL_Surface* s=src?SDL_ConvertSurfaceFormat(src,SDL_PIXELFORMAT_RGBA32,0):nullptr; if(src)SDL_FreeSurface(src); GLuint t=0;g.GenTextures(1,&t);g.BindTexture(GL_TEXTURE_2D,t);g.TexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_LINEAR);g.TexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);g.TexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_REPEAT);g.TexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_REPEAT);if(s){g.TexImage2D(GL_TEXTURE_2D,0,GL_RGBA,s->w,s->h,0,GL_RGBA,GL_UNSIGNED_BYTE,s->pixels);SDL_FreeSurface(s);}else g.TexImage2D(GL_TEXTURE_2D,0,GL_RGBA,1,1,0,GL_RGBA,GL_UNSIGNED_BYTE,fallback);g.GenerateMipmap(GL_TEXTURE_2D);return t;
}
} // namespace

NativePbrRenderer::~NativePbrRenderer(){shutdown();}
NativePbrRenderer::Matrix4 NativePbrRenderer::identity(){Matrix4 m{};m[0]=m[5]=m[10]=m[15]=1;return m;}
bool NativePbrRenderer::init(SDL_Window* w){shutdown();if(!w)return false;window_=w;gl_=new GLFunctions();if(!loadFunctions(*gl_)){delete gl_;gl_=nullptr;return false;}program_=makeProgram(*gl_);if(!program_){shutdown();return false;}uView_=gl_->GetUniformLocation(program_,"uView");uProjection_=gl_->GetUniformLocation(program_,"uProjection");uModel_=gl_->GetUniformLocation(program_,"uModel");uCamera_=gl_->GetUniformLocation(program_,"uCamera");uLight_=gl_->GetUniformLocation(program_,"uLight");uBaseColor_=gl_->GetUniformLocation(program_,"uBaseColor");uNormal_=gl_->GetUniformLocation(program_,"uNormal");uOrm_=gl_->GetUniformLocation(program_,"uOrm");initialized_=true;return true;}
void NativePbrRenderer::releaseGeometry(){if(!gl_)return;if(vbo_)gl_->DeleteBuffers(1,&vbo_);if(vao_)gl_->DeleteVertexArrays(1,&vao_);vbo_=vao_=0;vertices_.clear();indexCount_=0;}
void NativePbrRenderer::releaseTextures(){if(!gl_)return;GLuint t[3]={baseColor_,normalMap_,ormMap_};gl_->DeleteTextures(3,t);baseColor_=normalMap_=ormMap_=0;}
void NativePbrRenderer::shutdown(){if(gl_){releaseGeometry();releaseTextures();if(program_)gl_->DeleteProgram(program_);delete gl_;gl_=nullptr;}program_=0;initialized_=false;window_=nullptr;}

bool NativePbrRenderer::loadObjWithMaps(const char* path,const char* base,const char* normal,const char* orm){if(!initialized_||!path)return false;std::ifstream in(path);if(!in)return false;releaseGeometry();std::vector<std::array<float,3>> p,n;std::vector<std::array<float,2>> uv;vertices_.clear();std::string line;while(std::getline(in,line)){std::stringstream ss(line);std::string tag;ss>>tag;if(tag=="v"){std::array<float,3>x{};ss>>x[0]>>x[1]>>x[2];p.push_back(x);}else if(tag=="vn"){std::array<float,3>x{};ss>>x[0]>>x[1]>>x[2];n.push_back(x);}else if(tag=="vt"){std::array<float,2>x{};ss>>x[0]>>x[1];uv.push_back(x);}else if(tag=="f"){std::vector<std::string> face;std::string x;while(ss>>x)face.push_back(x);for(size_t k=1;k+1<face.size();++k){std::string q[3]={face[0],face[k],face[k+1]};Vertex v[3]{};for(int j=0;j<3;++j){int a=idx(token(q[j],0),p.size());int b=token(q[j],1).empty()?-1:idx(token(q[j],1),uv.size());int c=token(q[j],2).empty()?-1:idx(token(q[j],2),n.size());if(a<0||a>=int(p.size()))return false;for(int z=0;z<3;++z)v[j].position[z]=p[a][z];if(b>=0&&b<int(uv.size())){v[j].uv[0]=uv[b][0];v[j].uv[1]=uv[b][1];}if(c>=0&&c<int(n.size()))for(int z=0;z<3;++z)v[j].normal[z]=n[c][z];}float e1[3],e2[3];for(int z=0;z<3;++z){e1[z]=v[1].position[z]-v[0].position[z];e2[z]=v[2].position[z]-v[0].position[z];}float cr[3]={e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]};float du1=v[1].uv[0]-v[0].uv[0],dv1=v[1].uv[1]-v[0].uv[1],du2=v[2].uv[0]-v[0].uv[0],dv2=v[2].uv[1]-v[0].uv[1],r=du1*dv2-du2*dv1;float t[3]={r? (e1[0]*dv2-e2[0]*dv1)/r:1,r?(e1[1]*dv2-e2[1]*dv1)/r:0,r?(e1[2]*dv2-e2[2]*dv1)/r:0};for(auto& x:v){if(x.normal[0]==0&&x.normal[1]==0&&x.normal[2]==0)std::copy(cr,cr+3,x.normal);std::copy(t,t+3,x.tangent);x.tangent[3]=1;vertices_.push_back(x);}}}}if(vertices_.empty())return false;gl_->GenVertexArrays(1,&vao_);gl_->BindVertexArray(vao_);gl_->GenBuffers(1,&vbo_);gl_->BindBuffer(GL_ARRAY_BUFFER,vbo_);gl_->BufferData(GL_ARRAY_BUFFER,vertices_.size()*sizeof(Vertex),vertices_.data(),GL_STATIC_DRAW);for(int i=0;i<4;++i){gl_->EnableVertexAttribArray(i);gl_->VertexAttribPointer(i,i==0?3:i==1?3:i==2?2:4,GL_FLOAT,GL_FALSE,sizeof(Vertex),reinterpret_cast<void*>(i==0?0:i==1?12:i==2?24:32));}const unsigned char white[4]={255,255,255,255}, flat[4]={128,128,255,255}, ormFallback[4]={255,204,0,255};releaseTextures();baseColor_=loadBmp(*gl_,base,white);normalMap_=loadBmp(*gl_,normal,flat);ormMap_=loadBmp(*gl_,orm,ormFallback);indexCount_=int(vertices_.size());return true;}

void NativePbrRenderer::render(const Matrix4& view,const Matrix4& projection,const Matrix4& model,int w,int h,Vec3 camera,Vec3 light){if(!loaded())return;if(w>0&&h>0)gl_->Viewport(0,0,w,h);gl_->Enable(GL_DEPTH_TEST);gl_->DepthFunc(GL_LESS);gl_->Enable(GL_CULL_FACE);gl_->CullFace(GL_BACK);gl_->UseProgram(program_);gl_->UniformMatrix4fv(uView_,1,GL_FALSE,view.data());gl_->UniformMatrix4fv(uProjection_,1,GL_FALSE,projection.data());gl_->UniformMatrix4fv(uModel_,1,GL_FALSE,model.data());gl_->Uniform3fv(uCamera_,1,camera.data());gl_->Uniform3fv(uLight_,1,light.data());gl_->ActiveTexture(GL_TEXTURE0);gl_->BindTexture(GL_TEXTURE_2D,baseColor_);gl_->Uniform1i(uBaseColor_,0);gl_->ActiveTexture(GL_TEXTURE1);gl_->BindTexture(GL_TEXTURE_2D,normalMap_);gl_->Uniform1i(uNormal_,1);gl_->ActiveTexture(GL_TEXTURE2);gl_->BindTexture(GL_TEXTURE_2D,ormMap_);gl_->Uniform1i(uOrm_,2);gl_->BindVertexArray(vao_);gl_->DrawArrays(GL_TRIANGLES,0,indexCount_);}
} // namespace yulin
