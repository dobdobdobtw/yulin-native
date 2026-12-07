#pragma once

#include <SDL2/SDL.h>

#include <vector>

namespace yulin {

struct HouseDefinition {
    float centerX{};
    float centerZ{};
    float width{5.8f};
    float depth{4.8f};
    float wallHeight{2.8f};
    float roofHeight{1.35f};
};

class NativeHouses {
public:
    NativeHouses();

    // 模型與碰撞共用 HouseDefinition，因此外牆外框就是碰撞外框。
    void render(SDL_Renderer* renderer, int width, int height, int horizon,
                float cameraX, float cameraZ, float yaw, float pitch, float fov) const;
    void resolvePlayerCollision(float& worldX, float& worldZ, float radius = 0.32f) const;
    const std::vector<HouseDefinition>& all() const { return houses_; }

private:
    std::vector<HouseDefinition> houses_;
};

} // namespace yulin
