#pragma once

#include "native_gameplay.hpp"

#include <string_view>

namespace yulin {

class NativeUi {
public:
    void setNotice(std::string_view notice) { notice_ = notice; }
    std::string_view notice() const { return notice_; }
    void refresh(const GameState& state) { state_ = &state; }
    const GameState* state() const { return state_; }

private:
    const GameState* state_{nullptr};
    std::string_view notice_{};
};

} // namespace yulin
