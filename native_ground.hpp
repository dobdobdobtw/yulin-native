#pragma once

#include <SDL2/SDL.h>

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
    int textureWidth_{0};
    int textureHeight_{0};
};

} // namespace yulin
