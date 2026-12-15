using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

/// <summary>
/// Headless CI build entry point for GameCI / GitHub Actions.
/// Invoked via: Unity -batchmode -executeMethod CIBuild.BuildAndroid
/// Builds the Vault 120 scene to Android APK at a path from env BUILD_OUTPUT (default build/Android/FalloutNYC.apk).
/// </summary>
public static class CIBuild
{
    private const string VaultScene = "Assets/FalloutPort/Scenes/Vault120.unity";

    public static void BuildAndroid()
    {
        Debug.Log("[CIBuild] === Fallout: NYC Android CI build ===");

        if (!File.Exists(VaultScene))
        {
            Debug.LogError("[CIBuild] Vault scene missing: " + VaultScene +
                           ". Run BuildVaultPort.Build() first or commit the generated scene.");
            EditorApplication.Exit(1);
            return;
        }

        // Use exactly the Vault 120 scene, not whatever is in EditorBuildSettings.
        var scenes = new[] { VaultScene };

        string output = Environment.GetEnvironmentVariable("BUILD_OUTPUT");
        if (string.IsNullOrEmpty(output))
            output = "build/Android/FalloutNYC.apk";
        output = Path.GetFullPath(output);
        Directory.CreateDirectory(Path.GetDirectoryName(output));

        var options = new BuildPlayerOptions
        {
            scenes = scenes,
            locationPathName = output,
            target = BuildTarget.Android,
            options = BuildOptions.None
        };

        Debug.Log("[CIBuild] scenes=" + string.Join(",", scenes) + " -> " + output);

        BuildReport report = BuildPipeline.BuildPlayer(options);
        var summary = report.summary;

        Debug.Log($"[CIBuild] result={summary.result} size={summary.totalSize} errors={summary.totalErrors} warnings={summary.totalWarnings} time={summary.totalTime}");

        if (summary.result != BuildResult.Succeeded)
        {
            Debug.LogError("[CIBuild] BUILD FAILED: " + summary.result);
            EditorApplication.Exit(1);
        }
        else
        {
            Debug.Log("[CIBuild] BUILD OK: " + output);
        }
    }
}
