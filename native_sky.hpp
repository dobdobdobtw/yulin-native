#pragma once

#include <SDL2/SDL.h>

namespace yulin {

class NativeSky {
public:
    void render(SDL_Renderer* renderer, int width, int height, int horizon,
                float yaw, float pitch, float worldTime) const;
};

} // namespace yulin
