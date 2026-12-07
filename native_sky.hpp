#pragma once

#include <SDL2/SDL.h>

namespace yulin {

class NativeSky {
public:
    ~NativeSky();
    bool load(SDL_Renderer* renderer, const char* path);
    void shutdown();
    void render(SDL_Renderer* renderer, int width, int height, int horizon,
                float cameraX, float cameraY, float yaw, float pitch,
                float fov, float worldTime) const;

private:
    SDL_Texture* panorama_{nullptr};
    int textureWidth_{0};
    int textureHeight_{0};
};

} // namespace yulin
