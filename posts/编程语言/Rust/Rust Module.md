# Rust Module

首先一个 Crate （编译单元）当中可以有多个 Module ~~（废话）~~

算了，引用一下 ——

![Rust 的层级盒子嵌套关系. Source: Andy Pearce](https://www.andy-pearce.com/blog/posts/2023/May/uncovering-rust-build-and-packaging/cargo-structure.svg)

然后就记得 module 默认 private，使用 `pub` 关键字即可使得其可以让父模块

开摆 ——

![[mod.svg]]