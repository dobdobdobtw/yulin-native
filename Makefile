CXX ?= g++
CXXFLAGS ?= -std=c++20 -O2 -Wall -Wextra -pedantic
SDL_CFLAGS := $(shell sdl2-config --cflags)
SDL_LIBS := $(shell sdl2-config --libs)
TARGET := yulin_native

.PHONY: all run clean
all: $(TARGET)

$(TARGET): main.cpp
	$(CXX) $(CXXFLAGS) $(SDL_CFLAGS) main.cpp -o $(TARGET) $(SDL_LIBS)

run: $(TARGET)
	./$(TARGET)

clean:
	rm -f $(TARGET)
