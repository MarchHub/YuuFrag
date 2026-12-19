# CUDA 中主存与显存之间的数据传输

融合进 GPU 等进行说明一下数据是如何在硬盘，CPU，内存等之间进行流转的。

首先一个编译好的可执行文件 `main` 躺在 SSD 上，接着执行 `./main`，操作系统会将程序相关的代码段、数据段等映射到进程的虚拟地址空间，并在需要的时候将对应的数据加载到主存中，交付 CPU 执行

接着我们假设有如下 CUDA 程序

```c++
__global__ void add_kernel(const float* a, const float* b, float* c, int n) {
    int idx = blockIdx.x * blockDim.x + threadIdx.x;
    if (idx < n) c[idx] = a[idx] + b[idx];
}

int main() {
    int n = 1000;
    size_t bytes = n * sizeof(float);

    // 1. 在主机侧准备输入
    float* h_a = (float*)malloc(bytes);
    float* h_b = (float*)malloc(bytes);
    float* h_c = (float*)malloc(bytes);
    for (int i = 0; i < n; i++) {
        h_a[i] = 1.0f;
        h_b[i] = 2.0f;
    }

    // 2. 在设备侧申请空间
    float *d_a, *d_b, *d_c;
    cudaMalloc(&d_a, bytes);
    cudaMalloc(&d_b, bytes);
    cudaMalloc(&d_c, bytes);

    // 3. 上传两个输入数组
    cudaMemcpy(d_a, h_a, bytes, cudaMemcpyHostToDevice);
    cudaMemcpy(d_b, h_b, bytes, cudaMemcpyHostToDevice);

    // 4. 提交核函数
    add_kernel<<<4, 256>>>(d_a, d_b, d_c, n);

    // 5. 取回结果
    cudaMemcpy(h_c, d_c, bytes, cudaMemcpyDeviceToHost);
    printf("h_c[0] = %.1f\n", h_c[0]);  // 3.0

    // 6. 释放空间
    cudaFree(d_a); cudaFree(d_b); cudaFree(d_c);
    free(h_a); free(h_b); free(h_c);
    return 0;
}
```

在一开始 `n`,`bytes` 等声明之后即存储在内存中的栈区（不考虑优化，比如什么常量折叠之类的），然后借助 `malloc` 等开辟的动态空间存储在内存中对应堆区，上述所有内容依旧在内存中存储

接着借助 `cudaMalloc` 表示说在 GPU 中开辟这么一段空间，然后返回地址存储在 `d_*` 中，不过值得注意的，此时返回的地址是在 GPU 中的地址，所以假设直接在 CPU 中执行解引用的话，会直接崩溃（段错误，因为 CPU 解引用会认为这个地址是内存中的地址，当然也不考虑现在已有的 UVA 机制）

然后再借助 `cudaMemcpy` 将数据从内存中搬运到显存中，此时会调用显卡上的 DMA 将这么 4000 字节从内存中取出，借助 PCIe 通道传输到显卡板载的显存当中

此处可以多说两句

- Host：宿主机，比如 CPU 和 内存
- Device：GPU 侧，比如显卡板载显存

好，战术性先跳过核函数的执行逻辑（单一职责这块，这篇先单独说点数据）

之后的 `free` 相关部分也是同理

那么整个流程可以发现，GPU 是无法直接处理 Host 处的数据的；而 CPU 也无法直接处理 Device 侧上存储的数据~~（废话）~~

以及阅读查找相关材料或者自己做点 Bench 很容易得到 —— PCIe 传输数据其实相对而言是慢的，即假设我有大批量的数据需要迭代（比如在训练 / 推理的时候），如果数据不断的在 Host 和 Device 之间经过 PCIe 进行交换，那么效率会非常低下。所以对于数据，假设常驻在显存中自己迭代运算，在必须的时候再回到内存里让 CPU 进行消费，一般而言是比较不错的链路，也是之后设计的时候值得注意的

（对于更有趣的锁页缓冲区之类的，挖坑待填）