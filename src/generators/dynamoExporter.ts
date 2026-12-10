import { generateRevit2026PythonScript, RevitScriptOptions } from './revit2026Script';

/**
 * Generates a native Autodesk Revit 2026 Dynamo Workspace (.dyn) JSON file.
 * Runs directly inside Revit 2026 (Manage -> Dynamo -> Open -> Run) with
 * ZERO external plugins required, creating an editable 2D ViewDrafting.
 */
export function generateRevit2026DynamoGraph(options: RevitScriptOptions): string {
  const safeScale = Math.max(1, Math.min(1000, Math.round(options.scaleRatio ?? 50)));
  const pythonCode = generateRevit2026PythonScript({
    ...options,
    scaleRatio: safeScale,
  });

  const dynamoGraph = {
    Uuid: 'a4c8b120-2026-4d2e-9a10-7b2e19002026',
    IsCustomNode: false,
    Description: `Creates a pure 2D editable Architectural Floor Plan (1082 x 511 cm outer / 471 cm clear, Scale 1:${safeScale}) in a native Revit 2026 Drafting View.`,
    Name: `PlanAvalieh_2D_Revit2026_1to${safeScale}`,
    ElementResolver: {
      ResolutionMap: {},
    },
    Inputs: [],
    Outputs: [],
    Nodes: [
      {
        ConcreteType: 'PythonNodeModels.PythonNode, PythonNodeModels',
        NodeType: 'PythonScriptNode',
        Code: pythonCode,
        Engine: 'CPython3',
        VariableInputPorts: true,
        Id: '9f8e7d6c5b4a3210fedcba9876543210',
        Inputs: [
          {
            Id: '11111111222233334444555566667777',
            Name: 'IN[0]',
            Description: 'Input #0',
            UsingDefaultValue: false,
            Level: 2,
            UseLevels: false,
            KeepListStructure: false,
          },
        ],
        Outputs: [
          {
            Id: '888888889999aaaabbbbccccddddeeee',
            Name: 'OUT',
            Description: 'Result of the python script',
            UsingDefaultValue: false,
            Level: 2,
            UseLevels: false,
            KeepListStructure: false,
          },
        ],
        Replication: 'Disabled',
        Description:
          'Runs a Python script inside Autodesk Revit 2026 to generate the editable 2D Drafting View.',
      },
    ],
    Connectors: [],
    Dependencies: [],
    NodeLibraryDependencies: [],
    Thumbnail: '',
    GraphDocumentationURL: null,
    ExtensionWorkspaceData: [
      {
        ExtensionGuid: '28992e1d-abb9-417f-8b1b-05e053bee670',
        Name: 'Properties',
        Version: '3.0',
        Data: {},
      },
    ],
    Author: 'ArchDraft 2D',
    Linting: {
      activeLinter: 'None',
      activeLinterId: '7b75fb44-43fd-4631-a878-29f4d5d8399a',
      warningCount: 0,
      errorCount: 0,
    },
    Bindings: [],
    View: {
      Dynamo: {
        ScaleFactor: 1.0,
        HasRunWithoutCrash: true,
        IsVisibleInDynamoLibrary: true,
        Version: '3.4.0.0',
        RunType: 'Manual',
        RunPeriod: '1000',
      },
      Camera: {
        Name: 'Background Preview',
        EyeX: -17.0,
        EyeY: 24.0,
        EyeZ: 50.0,
        LookX: 12.0,
        LookY: -13.0,
        LookZ: -58.0,
        UpX: 0.0,
        UpY: 1.0,
        UpZ: 0.0,
      },
      ConnectorPins: [],
      NodeViews: [
        {
          Id: '9f8e7d6c5b4a3210fedcba9876543210',
          ShowGeometry: true,
          Name: 'Generate 2D Floor Plan (Revit 2026)',
          Excluded: false,
          X: 260.0,
          Y: 220.0,
        },
      ],
      Annotations: [],
      X: 0.0,
      Y: 0.0,
      Zoom: 1.0,
    },
  };

  return JSON.stringify(dynamoGraph, null, 2);
}
