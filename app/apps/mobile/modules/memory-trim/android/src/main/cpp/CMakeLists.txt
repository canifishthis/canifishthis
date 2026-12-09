cmake_minimum_required(VERSION 3.22)
project(memorytrim)
add_library(memorytrim SHARED memorytrim.cpp)
# T1261 (16 KB pages): NDK r27 (React Native 0.88) does not align to 16 KB by default; Play rejects a 4 KB-aligned .so.
target_link_options(memorytrim PRIVATE "-Wl,-z,max-page-size=16384")
