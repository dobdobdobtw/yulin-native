CXX ?= g++
CXXFLAGS ?= -std=c++20 -O2 -Wall -Wextra -pedantic
SDL_CFLAGS := $(shell sdl2-config --cflags)
SDL_LIBS := $(shell sdl2-config --libs)
TARGET := yulin_native

.PHONY: all run clean
all: $(TARGET)

NATIVE_SOURCES := main.cpp native_gameplay.cpp native_rules.cpp native_city.cpp native_crowd.cpp native_dialogue.cpp native_emperor.cpp native_camera.cpp native_ui.cpp native_renderer.cpp native_services.cpp native_sky.cpp native_ground.cpp native_houses.cpp native_model.cpp native_pbr.cpp

$(TARGET): $(NATIVE_SOURCES) native_gameplay.hpp native_city.hpp native_crowd.hpp native_dialogue.hpp native_emperor.hpp native_camera.hpp native_ui.hpp native_renderer.hpp native_services.hpp native_sky.hpp native_ground.hpp native_houses.hpp native_model.hpp native_pbr.hpp
	$(CXX) $(CXXFLAGS) $(SDL_CFLAGS) $(NATIVE_SOURCES) -o $(TARGET) $(SDL_LIBS) -lGL

run: $(TARGET)
	./$(TARGET)

clean:
	rm -f $(TARGET)
