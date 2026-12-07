#pragma once

#include <SDL2/SDL.h>

#include <array>

namespace yulin {

class NativeDialogue {
public:
    ~NativeDialogue();
    bool load(SDL_Renderer* renderer);
    void shutdown();
    void render(SDL_Renderer* renderer, int index, int x, int y) const;

private:
    std::array<SDL_Texture*, 7> textures_{};
};

} // namespace yulin
