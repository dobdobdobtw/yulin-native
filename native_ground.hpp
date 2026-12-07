#pragma once

#include <SDL2/SDL.h>

#include <cstdint>
#include <vector>

namespace yulin {

class NativeGround {
public:
    ~NativeGround();
    bool load(SDL_Renderer* renderer, const char* path);
    void shutdown();
    void render(SDL_Renderer* renderer, int width, int height, int horizon,
                float worldX, float worldY, float yaw, float pitch, float fov) const;

private:
    SDL_Texture* texture_{nullptr};
    mutable SDL_Texture* rasterTexture_{nullptr};
    int textureWidth_{0};
    int textureHeight_{0};
    mutable int rasterWidth_{0};
    mutable int rasterHeight_{0};
    int sourceWidth_{0};
    int sourceHeight_{0};
    std::vector<std::uint32_t> sourcePixels_;
    mutable std::vector<std::uint32_t> rasterPixels_;
};

} // namespace yulin
