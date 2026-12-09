% Anteena repository startup hook.
% MATLAB runs this automatically when the repository root is on the MATLAB
% search path/current folder at launch. For launching from any other folder,
% use install_live_link.bat once to add a startup hook to your MATLAB userpath.
try
    if ~batchStartupOptionUsed
        anteenaRoot = fileparts(mfilename('fullpath'));
        addpath(fullfile(anteenaRoot, 'matlab'));
        antenna_web_panel;
    end
catch anteenaStartupErr
    warning('anteena:webPanelStartup', ...
        'Anteena panel was not started: %s', anteenaStartupErr.message);
end
