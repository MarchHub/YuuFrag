# Rust Struct

rust 的思路也挺好的，`struct` 本身仅是数据的组合，然后将行为 / 方法作为 `impl` 单独在外部实现，对于需要做运行期行为分发的抽象，不是像 cpp 那样用虚函数实现，而是手动写 `trait` 然后再进行具体实现实现多态

然后数据也是可以通过组合的思路整理在一起，不赖

## myself, yourself

~~neta一下这个作品，小清水赛高！~~

`struct` 也涉及对应所有权转交的事情，所以对于其中的 `self` 进行简单的例子说明（其实是重温一下所有权移交的事情）

```rust
struct Circle {
	label: String,
	radius: f64
}
```

对于上述简单的结构体，先看最简单的 ——

```rust
impl Circle {
	fn new(label: impl Into<String>, radius: f64) -> Self {
		Self { label: label.info(), radius }
	}
}
```

`Self` 实际上就是语法糖，是当前这个类型的别名，以及当前的方法首个参数不带 `self`，所以是当前类的关联函数，即可以通过 `Circle::new()` 来进行调用，它是绑定在类型本身身上，而不是某一个具体的实例，或许有点类似其他语言中的静态成员方法（

那么上点正经的，首先 `self` 指向当前操作对象本身，其实也算是一种语法糖，不妨拆开来看

- `self` -> `self: Self`：值传递，移交所有权
- `&self` -> `self: &Self`：不可变借用
- `&mut self` -> `self: &mut Self`：可变借用

```rust
impl Circle {
	// 此处就是不可变的借用，外部调用 c.label() 的时候实际传递只读指针
	fn label(&self) -> &str {
		&self.label
	}
	
	// 可变借用，在外部调取的期间排斥其他对于当前实例的读写
	fn scale(&mut self, factor: f64) {
		self.radius *= factor;
	}
}
```

那么更实际的，看一下链式调用的情景 —— 首先可以一直传递所有权

```rust
impl Circle {
	fn with_scale(mut self, scale: f64) -> Self {
		self.radius *= radius;
		self
	}
}

let c = Circle::new("circle", 1.0)
		.with_scale(2.5)
		.with_scale(11.4);
```

此时所有权就在不断的链式调用中被移交给下一个调用，最后被 `c` 接收

另一种方法即利用可变借用不断进行字段的修改，但是所有权一直保留在当前的实例中

```rust
impl Circle {
    fn set_label(&mut self, label: impl Into<String>) -> &mut Self {
        self.label = label.into();
        self
    }

    fn scale_mut(&mut self, factor: f64) -> &mut Self {
        self.radius *= factor;
        self
    }
}

let mut c = Circle::new("circle", 1.0);
c.set_label("New Label").scale_mut(11.4);
```

这样传递的时候仅传递指针，不赖，但是缺点在于无法在创建的时候就直接进行链式调用（因为是临时值在借用的时候返回的可变指针会变成悬垂指针

但是写一个收尾方法接受可变指针然后把里面内容掏出来重新构造一个新的对象返回所有权又何尝不可

```rust
impl Circle {
    // 收尾方法：接收 &mut self，返回一个拥有完整所有权的新 Self
    fn finish(&mut self) -> Self {
        Self {
            // 把堆上的字符串扣出来
            label: std::mem::take(&mut self.label),
            radius: self.radius,
        }
    }
}
```

## trait

类似 golang 中的 interface，依旧先看例子

```rust
trait Draw {
	// 必须实现的方法
	fn bounds(&self) -> (f64, f64);

	// 带默认实现的方法
	fn describe(&self) -> String {
		let (w, h) = self.bounds();
		format!("bounding box: {w:.1} x {h:.1}");
	}
}

impl Draw for Circle {
	fn bounds(&self) -> (f64, f64) {
		(self.radius * 2.0, self.radius * 2.0)
	}
	
	// 不重载 describe
}
```

在 rust 中， trait 默认走的是编译期分发，只有显式写了 `dyn` 才会切到 Runtime 动态分发

```cpp
fn render(item: &impl Draw) {
	println!("{}", item.describe());
}

let c = Circle::new("C1", 1.14);
render(&c);    // 编译期已确认
```

上述的 `impl` 实际上是泛型的语法糖，类似于 cpp 中的  `template`，所以在运行时无额外开销

```cpp
template <typename T>
void render(const T& item) {
	std::cout << item.describe() << std::endl;
}

Circle c {"C1", 5.14};
render(c);
```

（当然用 `concept` 进行自省检查鸭子类型也可以）

那么在 Runtime 进行分发，cpp 中我们非常熟悉的，使用基类指针。那么对应在 rust 中，需要使用 `dyn` 关键字进行

```rust
fn render_dyn(item: &dyn Draw) {
    println!("{}", item.describe());
}

fn run(use_circle: bool) {
    let c = Circle::new("c1", 2.0);
    let s = Square { size: 5.0 };

    let shape: &dyn Draw = if use_circle { &c } else { &s };

    render_dyn(shape);
}
```

此处就相当于整了一个 `shape` 变量，在 Runtime 的时候来对应指向哪个类型的引用，最后 `render`。对应的

```cpp
void render_dyn(const Draw& item) {
    std::cout << item.describe() << '\n';
}

void run(bool use_circle) {
    Circle c{"c1", 2.0};
    Square s{5.0};

    // 用基类指针接住不同子类，具体调谁留到运行期查虚表
    const Draw* shape = nullptr;
    if (use_circle) {
        shape = &c;
    } else {
        shape = &s;
    }

    render_dyn(*shape);
}
```

此处的选择也非常简单，`&dyn Trait` 或 `Box<dyn Trait>` 声明之后会类似于创建两个指针，一个指向数据本身，一个指向全局中对应的“虚函数表”进行对应分发。可以发现这完全是“外置”，即虚指针和虚函数表不随着 struct 类本身存储（cpp virtual 的实现方法），而是通过外置的非侵入式实现，这就说明，甚至对于 `i32` 之类的简单类型，也可以使用 `impl` 等来进行分发（

值得注意，`impl Trait for Type` 里，`Trait` 和 `Type` 至少得有一个是自己当前 crate 定义的