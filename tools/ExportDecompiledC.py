# @category Export
import os
from ghidra.app.decompiler import DecompInterface
from ghidra.util.task import ConsoleTaskMonitor

def run():
    args = getScriptArgs()
    if len(args) < 1:
        print("Please provide the output directory.")
        return
        
    outdir = args[0]
    prog_name = currentProgram.getName()
    outfile = os.path.join(outdir, prog_name + ".c")
    
    print("Exporting decompiled C code to " + outfile)
    
    monitor = ConsoleTaskMonitor()
    decomplib = DecompInterface()
    decomplib.openProgram(currentProgram)
    
    fm = currentProgram.getFunctionManager()
    funcs = fm.getFunctions(True)
    
    with open(outfile, "w") as f:
        for func in funcs:
            # decompile function with a timeout of 30 seconds
            results = decomplib.decompileFunction(func, 30, monitor)
            if results.decompileCompleted():
                c_code = results.getDecompiledFunction().getC()
                f.write(c_code)
                f.write("\n\n")
            else:
                f.write("// Failed to decompile " + func.getName() + "\n\n")
                
    print("Done exporting " + prog_name)

run()
