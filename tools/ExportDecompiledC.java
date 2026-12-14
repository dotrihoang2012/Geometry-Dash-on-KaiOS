// @category Export
import java.io.File;
import java.io.FileWriter;
import java.io.IOException;

import ghidra.app.decompiler.DecompInterface;
import ghidra.app.decompiler.DecompileResults;
import ghidra.app.script.GhidraScript;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.FunctionIterator;
import ghidra.program.model.listing.Program;
import ghidra.util.task.ConsoleTaskMonitor;

public class ExportDecompiledC extends GhidraScript {
    @Override
    protected void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length < 1) {
            println("Please provide the output directory.");
            return;
        }
        
        String outdir = args[0];
        
        // currentProgram is inherited from GhidraScript
        String progName = currentProgram.getName();
        File outfile = new File(outdir, progName + ".c");
        
        println("Exporting decompiled C code to " + outfile.getAbsolutePath());
        
        ConsoleTaskMonitor monitor = new ConsoleTaskMonitor();
        DecompInterface decomplib = new DecompInterface();
        decomplib.openProgram(currentProgram);
        
        FunctionIterator funcs = currentProgram.getFunctionManager().getFunctions(true);
        
        try (FileWriter writer = new FileWriter(outfile)) {
            for (Function func : funcs) {
                DecompileResults results = decomplib.decompileFunction(func, 30, monitor);
                if (results != null && results.decompileCompleted()) {
                    String cCode = results.getDecompiledFunction().getC();
                    writer.write(cCode);
                    writer.write("\n\n");
                } else {
                    writer.write("// Failed to decompile " + func.getName() + "\n\n");
                }
            }
        } catch (IOException e) {
            println("Error writing to file: " + e.getMessage());
        }
        
        println("Done exporting " + progName);
    }
}
