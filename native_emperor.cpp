#include "native_emperor.hpp"

#include <algorithm>
#include <cmath>

namespace yulin {

void NativeEmperor::spawn(float x, float z, float yaw) { pose_ = {x, z, yaw, 0.0f}; }
void NativeEmperor::look(float yaw, float pitch) { pose_.yaw = yaw; pose_.pitch = std::clamp(pitch, -0.72f, 0.72f); }

void NativeEmperor::move(float forward, float side, float dt, float speed) {
    const float length = std::sqrt(forward * forward + side * side);
    if (length < 0.001f) return;
    forward /= length; side /= length;
    pose_.x += (std::sin(pose_.yaw) * forward + std::cos(pose_.yaw) * side) * speed * dt;
    pose_.z += (-std::cos(pose_.yaw) * forward + std::sin(pose_.yaw) * side) * speed * dt;
}

bool NativeEmperor::toggleSword() {
    const bool drawn = sword_ == SwordState::Sheathed || sword_ == SwordState::Sheathing;
    sword_ = drawn ? SwordState::Drawing : SwordState::Sheathing;
    return drawn;
}

bool NativeEmperor::swingSword() {
    if (sword_ != SwordState::Drawn || slashCooldown_ > 0.0f) return false;
    slashTimer_ = 0.32f;
    slashCooldown_ = 0.36f;
    return true;
}

void NativeEmperor::update(float dt) {
    slashTimer_ = std::max(0.0f, slashTimer_ - dt);
    slashCooldown_ = std::max(0.0f, slashCooldown_ - dt);
    swordProgress_ += (sword_ == SwordState::Drawing ? 1.0f : sword_ == SwordState::Sheathing ? -1.0f : 0.0f) * dt / 0.36f;
    swordProgress_ = std::clamp(swordProgress_, 0.0f, 1.0f);
    if (swordProgress_ >= 1.0f) sword_ = SwordState::Drawn;
    if (swordProgress_ <= 0.0f) sword_ = SwordState::Sheathed;
}

} // namespace yulin
