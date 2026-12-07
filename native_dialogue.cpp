#include "native_dialogue.hpp"

#include <algorithm>
#include <string>

namespace yulin {

NativeDialogue::~NativeDialogue() { shutdown(); }

bool NativeDialogue::load(SDL_Renderer* renderer) {
    shutdown();
    if (!renderer) return false;
    bool complete = true;
    for (int i = 0; i < static_cast<int>(textures_.size()); ++i) {
        const std::string path = "assets/dialogue/dialogue_" + std::to_string(i) + ".bmp";
        SDL_Surface* surface = SDL_LoadBMP(path.c_str());
        if (!surface) { complete = false; continue; }
        textures_[i] = SDL_CreateTextureFromSurface(renderer, surface);
        SDL_FreeSurface(surface);
        if (!textures_[i]) complete = false;
        else SDL_SetTextureBlendMode(textures_[i], SDL_BLENDMODE_BLEND);
    }
    return complete;
}

void NativeDialogue::shutdown() {
    for (auto*& texture : textures_) {
        if (texture) SDL_DestroyTexture(texture);
        texture = nullptr;
    }
}

void NativeDialogue::render(SDL_Renderer* renderer, int index, int x, int y) const {
    if (!renderer || index < 0 || index >= static_cast<int>(textures_.size()) || !textures_[index]) return;
    SDL_Rect destination{x, y, 220, 38};
    SDL_RenderCopy(renderer, textures_[index], nullptr, &destination);
}

} // namespace yulin
