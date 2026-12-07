#pragma once

#include <string_view>

namespace yulin {

struct EmperorPose { float x{15.0f}; float z{7.0f}; float yaw{}; float pitch{}; };
enum class SwordState { Sheathed, Drawing, Drawn, Sheathing };

class NativeEmperor {
public:
    void spawn(float x, float z, float yaw);
    void look(float yaw, float pitch);
    void move(float forward, float side, float dt, float speed = 4.2f);
    bool toggleSword();
    bool swingSword();
    void update(float dt);
    const EmperorPose& pose() const { return pose_; }
    SwordState swordState() const { return sword_; }
    bool isSwinging() const { return slashTimer_ > 0.0f; }
    std::string_view title() const { return "天子"; }

private:
    EmperorPose pose_{};
    SwordState sword_{SwordState::Sheathed};
    float swordProgress_{};
    float slashTimer_{};
    float slashCooldown_{};
};

} // namespace yulin
