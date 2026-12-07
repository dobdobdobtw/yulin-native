#pragma once

#include <SDL2/SDL.h>

#include <array>
#include <string>
#include <vector>

namespace yulin {

class NativeModel {
public:
    bool loadObj(const char* path);
    bool loaded() const { return !vertices_.empty() && !triangles_.empty(); }
    void render(SDL_Renderer* renderer, int width, int height, int horizon, float fov,
                float cameraX, float cameraY, float yaw, float modelX, float modelY,
                Uint8 r, Uint8 g, Uint8 b, int animationMode, float timeSeconds) const;

private:
    struct Vertex { float x{}, y{}, z{}; };
    struct Triangle { int a{}, b{}, c{}; };
    std::vector<Vertex> vertices_;
    std::vector<Triangle> triangles_;
    float minY_{0.0f};
    float maxY_{1.0f};
};

} // namespace yulin
