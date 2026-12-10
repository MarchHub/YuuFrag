# Roslyn 001

众所周知，Unity Cli 提供了 `eval` 指令可以直接在运行期执行任意 C# 代码，那么其底层原理其实不会非常复杂，拆解的极其极其简单进行说明（~~极其猫附体这块~~

先说整个数据流，`cli` 转发 `eval` 收到的代码文本，在进程内编译成内存中的 `.dll` 字节流，然后加载到 runtime 当中，最后利用反射执行入口方法

说起来略显干巴，进行一个最小的 playground

## 整理代码

首先传入代码可能会调用 `Rigidbody` 之类的引擎侧专有内容，以及统一一个入口方法 —— 将传入的代码片段整理成一个合法的编译单元

```csharp
// 极简控制台 playground 里先用基础运算模拟用户输入；
// 换到 Unity 里，这里就可以直接写 Rigidbody / GameObject 调用
string userCode = """
    int a = 6;
    int b = 7;
    return a * b;
    """;

string sourceCode = $$"""
    using System;
    // 在 Unity 侧这里会同步补齐 using UnityEngine; using UnityEditor;

    public static class EvalHost
    {
        public static object Execute()
        {
            {{userCode}}
        }
    }
    """;
```

## 编译

经由上述的补齐，接下来先调用 Roslyn 将纯文本进行词法 / 语法解析

```csharp
SyntaxTree syntaxTree = CSharpSyntaxTree.ParseText(sourceCode);
```

上述即完成了编译前端的 Lexer 和 Parser，将源码字符串转成了 AST，不过距离可以编译成程序集，其依旧缺少元数据引用和真正的编译

比如使用到了 `Rigidbody`，但是即使写了 `using` 语句它依旧不知道具体的刚体是什么 —— 而这些记录都在 C# 中编译好的程序集（`.dll`）中，所以我们需要进行一次引用

```csharp
var references = ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!)
    .Split(Path.PathSeparator)
    .Select(path => MetadataReference.CreateFromFile(path));
```

上述是一个极其化简的实现，利用 `TRUSTED_PLATFORM_ASSEMBLIES` (TPA) 引入当前所有核心标准库的 `dll` 绝对路径，接着利用分隔符分割，最后提取 Metadata 加载进来。假设需要其他的话，比如依赖现在的执行宿主，即可以 `AppDomain.CurrentDomain.GetAssemblies()` 进行拉取

此处读取外部 Metadata 只是给编译器递一份「类型说明书」（只读声明不抄实现）；真正编译时，Roslyn 会往新生成的 `.dll` 里打一张符号「欠条」，具体实现等运行期 JIT 执行到该处时再动态绑定调用。

那么最后就可以进行正常的编译成 `dll` 生成字节码，并且载入字节流进行传输 ——

```csharp
var compilation = CSharpCompilation.Create(
    assemblyName: "DynamicEval",
    syntaxTrees: new[] { syntaxTree },
    references: references,
    options: new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary));

using var ms = new MemoryStream();
var emitResult = compilation.Emit(ms);
if (!emitResult.Success)
{
    foreach (var err in emitResult.Diagnostics.Where(d => d.Severity == DiagnosticSeverity.Error))
        Console.WriteLine(err);
    return;
}
```

## 执行

有了内存中的字节流（当前，走网络传输等也都可以）之后，就可以放进现在的 Runtime 接管，进行解析然后登记到当前的程序集运行域中，最后利用反射调用 Invoke 方法，然后交付给 Runtime 的 JIT 即可

```csharp
Assembly asm = Assembly.Load(ms.ToArray());
Type hostType = asm.GetType("EvalHost")!;
MethodInfo method = hostType.GetMethod("Execute")!;
object? result = method.Invoke(null, null);

Console.WriteLine(result);
```

## callback

回到之前 Unity 的事情 —— 换下元数据来源，然后把编译过程不阻塞主线程，以及需要考虑 GC / 异常等各种繁琐的事情，写的很现代很健壮，大抵就是 Unity 的 eval 实现了