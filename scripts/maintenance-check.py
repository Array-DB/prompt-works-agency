"""Validate generated units offline and run their command in an isolated home."""
import configparser, json, os, shlex, subprocess, tempfile
from pathlib import Path

entry=Path(__file__).resolve().parents[1]/'bin/prompt-works.js'
with tempfile.TemporaryDirectory() as root:
    home=Path(root)
    config=home/'config'
    stub=home/'systemctl'
    stub.write_text('#!/bin/sh\nexit 0\n')
    stub.chmod(0o700)
    env=dict(os.environ,HOME=root,USERPROFILE=root,XDG_RUNTIME_DIR=root,XDG_CONFIG_HOME=str(config),
             PATH=root+os.pathsep+os.environ['PATH'])
    subprocess.run(['node',str(entry),'maintain-order','schedule'],env=env,cwd=home,
                   check=True,capture_output=True)
    units=config/'systemd/user'
    service=units/'prompt-works-maintain-order.service'
    timer=units/'prompt-works-maintain-order.timer'
    units_config=configparser.ConfigParser(interpolation=None)
    units_config.read([str(service),str(timer)])
    assert units_config['Service']['Type']=='oneshot' and units_config['Service']['UMask']=='0077'
    assert units_config['Timer']['Unit']==service.name and units_config['Timer'].getboolean('Persistent')
    assert units_config['Timer']['OnCalendar']=='*-*-* 09:00:00'
    checked=subprocess.run(['systemd-analyze','--user','verify',str(service),str(timer)],env=env,capture_output=True,text=True)
    if checked.returncode:
        if 'Failed to setup working directory' not in checked.stderr:
            raise RuntimeError(checked.stderr)
        print('BLOCKED systemd-analyze --user verify:',checked.stderr.strip())
    else:
        print('PASS systemd-analyze --user verify')
    subprocess.run(['systemd-analyze','calendar','*-*-* 09:00:00'],check=True,env=env)
    cmd=shlex.split(next(line[10:] for line in service.read_text().splitlines() if line.startswith('ExecStart=')))
    assert cmd[-2:]==['maintain-order','run']
    for n in range(2):
        sample=home/f'intake-{n}.pdf'
        sample.write_text(str(n))
        subprocess.run(cmd,check=True,env=env,cwd=home,capture_output=True)
        report=home/'.prompt-works/maintain-order/latest.json'
        data=json.loads(report.read_text())
        assert len(data['intake'])==n+1 and data['areaCounts']['Home']>=n+1
        assert report.stat().st_mode&0o777==0o600
        assert sample.read_text()==str(n)
    print('PASS generated unit settings, calendar and two ExecStart runs. No live user timer installed.')
