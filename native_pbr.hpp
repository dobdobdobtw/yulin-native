#pragma once

#include <SDL2/SDL.h>
#include <SDL2/SDL_opengl.h>

#include <array>
#include <string>
#include <vector>

namespace yulin {

// Minimal static-building PBR renderer.  The caller owns the SDL window and
// must make its OpenGL context current before calling init/render/shutdown.
class NativePbrRenderer {
public:
    // Public declaration keeps the implementation's proc-table loader local;
    // GL types still remain out of the renderer's public API.
    struct GLFunctions;
    using Matrix4 = std::array<float, 16>; // column-major, OpenGL convention
    using Vec3 = std::array<float, 3>;

    NativePbrRenderer() = default;
    ~NativePbrRenderer();
    NativePbrRenderer(const NativePbrRenderer&) = delete;
    NativePbrRenderer& operator=(const NativePbrRenderer&) = delete;

    // Loads GL entry points and builds the GLSL 3.30 PBR program.
    bool init(SDL_Window* window);
    void shutdown();

    // OBJ supports v/vt/vn, v//vn, v/vt and v faces.  The three BMP maps are
    // optional: an empty path uses a constant material fallback.  ORM is
    // packed as occlusion (R), roughness (G), metallic (B).
    bool loadObjWithMaps(const char* obj, const char* baseColorBmp,
                         const char* normalBmp, const char* ormBmp);

    // camera and model matrices are column-major.  viewportWidth/Height are
    // used for glViewport; lightDirection is a normalized world-space vector.
    void render(const Matrix4& view, const Matrix4& projection,
                const Matrix4& model = identity(), int viewportWidth = 0,
                int viewportHeight = 0, Vec3 cameraPosition = {0.0f, 0.0f, 3.0f},
                Vec3 lightDirection = {-0.4f, -1.0f, -0.3f});

    bool loaded() const { return initialized_ && !vertices_.empty(); }

    static Matrix4 identity();

private:
    struct Vertex { float position[3], normal[3], uv[2], tangent[4]; };
    GLFunctions* gl_{nullptr};
    SDL_Window* window_{nullptr};
    unsigned int program_{0}, vao_{0}, vbo_{0};
    unsigned int baseColor_{0}, normalMap_{0}, ormMap_{0};
    int indexCount_{0};
    bool initialized_{false};
    std::vector<Vertex> vertices_;
    int uView_{-1}, uProjection_{-1}, uModel_{-1}, uCamera_{-1}, uLight_{-1};
    int uBaseColor_{-1}, uNormal_{-1}, uOrm_{-1};

    void releaseGeometry();
    void releaseTextures();
};

} // namespace yulin
