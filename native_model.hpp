#pragma once

#include <SDL2/SDL.h>

#include <array>
#include <string>
#include <vector>

namespace yulin {

class NativeModel {
public:
    ~NativeModel();
    bool loadObj(SDL_Renderer* renderer, const char* path, const char* texturePath);
    void shutdown();
    bool loaded() const { return !vertices_.empty() && !triangles_.empty(); }
    void render(SDL_Renderer* renderer, int width, int height, int horizon, float fov,
                float cameraX, float cameraY, float yaw, float modelX, float modelY,
                float modelYaw, Uint8 r, Uint8 g, Uint8 b,
                int animationMode, float timeSeconds) const;

private:
    struct Vertex { float x{}, y{}, z{}, u{}, v{}; };
    struct Triangle { int a{}, b{}, c{}; };
    std::vector<Vertex> vertices_;
    std::vector<Triangle> triangles_;
    SDL_Texture* texture_{nullptr};
    float minY_{0.0f};
    float maxY_{1.0f};
    bool hasUV_{false};
    mutable std::vector<std::size_t> renderOrder_;
    mutable float renderOrderYaw_{1000.0f};
};

} // namespace yulin
